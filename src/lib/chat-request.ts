// Server-side checks on what the browser sends before it reaches Google.
import type { Content } from "@google/genai";
import { DECLARATIONS } from "./declarations";
import { CURRENCIES, MAX_MESSAGE_LENGTH } from "./types";

export const MAX_BODY = 120_000;
const TOOL_NAMES = new Set(DECLARATIONS.map((d) => d.name));
const PART_KEYS = new Set(["text", "functionCall", "functionResponse", "thoughtSignature", "thought"]);

export type ChatRequest = { contents: Content[]; today: string; currency: string; useBackup: boolean };

export function parseChatRequest(raw: string): ChatRequest | { error: string } {
  const bad = { error: "That request could not be read. Start a new chat and try again." };
  if (raw.length > MAX_BODY) return { error: "This chat has grown too long. Start a new chat." };
  let body: ChatRequest;
  try {
    body = JSON.parse(raw);
  } catch {
    return bad;
  }
  const { contents, today, currency } = body ?? {};
  if (!Array.isArray(contents) || contents.length < 1 || contents.length > 60) return bad;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !(CURRENCIES as readonly string[]).includes(currency)) return bad;
  for (const c of contents) {
    if (!c || (c.role !== "user" && c.role !== "model") || !Array.isArray(c.parts) || !c.parts.length) return bad;
    for (const p of c.parts) {
      if (!p || typeof p !== "object" || Object.keys(p).some((k) => !PART_KEYS.has(k))) return bad;
      const call = p.functionCall ?? p.functionResponse;
      if (call && !TOOL_NAMES.has(call.name ?? "")) return bad;
      if (c.role === "user" && p.text !== undefined && (typeof p.text !== "string" || p.text.length > MAX_MESSAGE_LENGTH))
        return { error: `Messages can be up to ${MAX_MESSAGE_LENGTH} characters.` };
    }
  }
  if (contents[contents.length - 1].role !== "user") return bad;
  return { contents, today, currency, useBackup: body.useBackup === true };
}
