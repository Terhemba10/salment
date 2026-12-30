"use client";
// Chat state lives outside React so it survives moving between pages.
import type { Content, Part } from "@google/genai";
import { useSyncExternalStore } from "react";
import type { Attachment } from "./attachments";
import { fingerprint, Proposal, runTool } from "./agent-tools";
import { todayISO } from "./data";
import { commit, getData } from "./store";
import { MAX_MESSAGE_LENGTH } from "./types";

export type Item =
  | { type: "user" | "agent" | "notice"; text: string }
  | { type: "proposal"; proposal: Proposal; status: "pending" | "saved" | "cancelled" | "stale" };

type State = { items: Item[]; busy: boolean; waiting: boolean };

const empty: State = { items: [], busy: false, waiting: false };
let state = empty;
let contents: Content[] = [];
let decide: ((approve: boolean) => void) | null = null;
let session = 0; // bumped on reset so an old request cannot write into a new chat
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}
const add = (item: Item) => set({ items: [...state.items, item] });

export const useChat = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => state,
    () => empty,
  );

export function resetChat() {
  session++;
  decide?.(false);
  decide = null;
  contents = [];
  set(empty);
}

export const answer = (approve: boolean) => decide?.(approve);

function trim() {
  // Drop whole old exchanges, so tool calls stay paired with their results.
  // File data is measured by the server separately, so leave it out of the text size.
  const size = () => JSON.stringify(contents, (key, value) => (key === "inlineData" ? undefined : value)).length;
  while (contents.length > 40 || size() > 60_000) {
    const next = contents.findIndex((c, i) => i > 0 && c.role === "user" && c.parts?.some((p) => p.text !== undefined));
    if (next < 0) return;
    contents = contents.slice(next);
  }
}

// Longest the visitor waits on the AI for one question. Time spent reading an approval card does not count.
const WAIT_MS = 31_000;
const TOO_SLOW = "The AI did not answer within 30 seconds. Google's free models may be busy. Please try again.";

async function handleCall(name: string, args: Record<string, unknown>, mine: number): Promise<Record<string, unknown>> {
  const today = todayISO();
  const outcome = runTool(getData(), name, args, today);
  if ("result" in outcome) return outcome.result;

  const { proposal } = outcome;
  const index = state.items.length;
  add({ type: "proposal", proposal, status: "pending" });
  set({ waiting: true });
  const approved = await new Promise<boolean>((resolve) => (decide = resolve));
  decide = null;
  if (mine !== session) return {};

  const mark = (status: "saved" | "cancelled" | "stale") =>
    set({ waiting: false, items: state.items.map((it, i) => (i === index && it.type === "proposal" ? { ...it, status } : it)) });
  if (!approved) {
    mark("cancelled");
    return { saved: false, note: "The visitor pressed Cancel. Nothing changed." };
  }
  // The records may have been edited elsewhere while the card was open.
  const fresh = runTool(getData(), name, args, today);
  if (!("proposal" in fresh) || fingerprint(fresh.proposal) !== fingerprint(proposal)) {
    mark("stale");
    return { saved: false, note: "The records changed before approval, so nothing was saved. Propose again if still wanted." };
  }
  // Same card as approved, rebuilt on the latest records so no other field is overwritten.
  commit(fresh.proposal.changes);
  mark("saved");
  return { saved: true };
}

function errorText(e: unknown) {
  if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) return TOO_SLOW;
  if (e instanceof TypeError) return "You seem to be offline. Please try again.";
  return (e as Error).message;
}

const hasFile = (c: Content) => !!c.parts?.some((p) => p.inlineData);

/** Returns false if the message was not answered, so the screen can keep the file for another try. */
export async function send(text: string, file?: Attachment): Promise<boolean> {
  const message = text.trim();
  if ((!message && !file) || state.busy || message.length > MAX_MESSAGE_LENGTH) return false;
  const mine = session;
  add({ type: "user", text: [message, file && `Attached: ${file.name}`].filter(Boolean).join("\n") });
  set({ busy: true });
  const parts0: Part[] = [];
  if (file) {
    const voice = file.mimeType.startsWith("audio/");
    parts0.push({ text: voice ? "Voice note from the visitor:" : `Attached file: ${file.name}` });
    parts0.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
  }
  if (message) parts0.push({ text: message });
  const asked: Content = { role: "user", parts: parts0 };
  const before = contents;
  // Only one file travels with the chat: a new one replaces the last, to stay within the upload limit.
  if (file)
    contents = contents.map((c) =>
      hasFile(c) ? { ...c, parts: c.parts!.map((p) => (p.inlineData ? { text: "(This earlier file is no longer attached.)" } : p)) } : c,
    );
  contents.push(asked);

  let waited = 0;
  let useBackup = false;
  try {
    for (let step = 0; step < 6; step++) {
      trim();
      const began = Date.now();
      const res = await fetch("/api/chat", {
        signal: AbortSignal.timeout(Math.max(1, WAIT_MS + (contents.some(hasFile) ? 15_000 : 0) - waited)),
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contents, today: todayISO(), currency: getData().currency, useBackup }),
      });
      const body = (await res.json().catch((e) => {
        if (e instanceof DOMException) throw e;
        return {};
      })) as { content?: Content; backup?: boolean; error?: string };
      waited += Date.now() - began;
      if (mine !== session) return true;
      if (!res.ok || !body.content) throw new Error(body.error || "Something went wrong. Please try again.");

      if (body.backup && !useBackup) {
        useBackup = true;
        add({ type: "notice", text: "The main model was busy, so a backup model is answering." });
      }

      contents.push(body.content); // kept exactly as received: Gemini needs its thought signatures back
      const parts = body.content.parts ?? [];
      const said = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join("").trim();
      if (said) add({ type: "agent", text: said });

      const calls = parts.flatMap((p) => (p.functionCall ? [p.functionCall] : []));
      if (!calls.length) {
        if (!said) add({ type: "notice", text: "The agent had nothing to say. Try rephrasing." });
        return true;
      }
      const results: Part[] = [];
      for (const call of calls) {
        const response = await handleCall(call.name ?? "", call.args ?? {}, mine);
        if (mine !== session) return true;
        results.push({ functionResponse: { id: call.id, name: call.name, response } });
      }
      contents.push({ role: "user", parts: results });
    }
    throw new Error("That took too many steps. Please ask in smaller parts.");
  } catch (e) {
    if (mine !== session) return true;
    // Forget the unfinished exchange so the next message starts from a valid history.
    const at = contents.indexOf(asked);
    contents = file ? before : contents.slice(0, Math.max(0, at));
    add({ type: "notice", text: errorText(e) });
    return false;
  } finally {
    if (mine === session) set({ busy: false, waiting: false });
  }
}
