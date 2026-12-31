"use client";
// Signed out: records live only in this browser's localStorage.
// Signed in: they live in the account's private rows in the database.
import { useSyncExternalStore } from "react";
import { applyChanges, emptyData, hasRecords, ownRecords, parseData, retireNumbers } from "./data";
import { addRows, rowChanges } from "./sync";
import { dueCopies } from "./repeat";
import { Details, hasDetails, parseDetails } from "./details";
import { exampleData } from "./examples";
import { codeOwed } from "./mfa";
import { readCopy, removeCopies, saveCopy } from "./offline";
import { supabase } from "./supabase";
import { failureReason, OFFLINE, readOnly, refusal } from "./write-rules";
import { Change, Data, EXTRA_KINDS } from "./types";

const KEY = "salment:v1";

// gate: nothing of a signed-in account is shown until it is "open".
export type Gate = "checking" | "code" | "error" | "open";
// extras: whether tasks, products, invoices and expenses can be saved (see supabase/3_more_records.sql).
export type Account = { known: boolean; userId: string; email: string; problem: string; guest: boolean; recovering: boolean; gate: Gate; extras: boolean; offline: boolean };
const unknown: Account = { known: false, userId: "", email: "", problem: "", guest: false, recovering: false, gate: "open", extras: true, offline: false };
const GUEST = "salment:guest"; // set when a visitor chooses to try Salment without an account
const SESSION = "sb-xkfcwdczdgzipysoawht-auth-token"; // where the sign-in library keeps the session

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;
/** True for an account without internet: its records can then only be looked at. */
const blocked = () => readOnly(account.userId, account.offline || offline());

/** Shows this account's kept copy, to look at only. False if there is none. */
function showCopy() {
  const copy = readCopy(localStorage, account.userId);
  if (!copy) return false;
  cache = copy.data;
  details = copy.details;
  account = { ...account, offline: true, gate: "open", problem: "" };
  return true;
}

let account = unknown;
let cache: Data | null = null;
let details: Details | null = null;
let queue: Promise<unknown> = Promise.resolve();
let writes = 0; // counts saves, so a slow reload cannot overwrite a newer change
let generation = 0; // bumped on sign-in and sign-out
let failures = 0; // saves to the account that did not work
const listeners = new Set<() => void>();
const userListeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function loadLocal(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = parseData(JSON.parse(raw));
      if (parsed) return parsed;
      localStorage.setItem(`${KEY}:unreadable`, raw); // keep a copy rather than lose it
    }
  } catch {
    // storage blocked or not JSON: fall back to examples
  }
  return exampleData();
}

const detailsKey = (owner: string) => `salment:details:${owner || "guest"}`;

function localDetails(owner: string): Details {
  try {
    return parseDetails(JSON.parse(localStorage.getItem(detailsKey(owner)) ?? "null"));
  } catch {
    return parseDetails(null);
  }
}

function keepDetails(owner: string, value: Details) {
  try {
    localStorage.setItem(detailsKey(owner), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

async function fetchData(owner: string): Promise<{ data: Data; details: Details; extras: boolean }> {
  const data = emptyData();
  for (let from = 0; ; from += 1000) {
    const { data: rows, error } = await supabase.from("records").select("kind,body").order("created_at").order("id").range(from, from + 999);
    if (error) throw error;
    addRows(data, rows);
    if (rows.length < 1000) break;
  }
  // "*" so that this works both before and after the details column is added.
  const { data: settings, error } = await supabase.from("settings").select("*").maybeSingle();
  if (error) throw error;
  if (settings) data.currency = settings.currency;
  const parsed = parseData(data);
  if (!parsed) throw new Error("Unreadable records");
  const { error: notReady } = await supabase.rpc("salment_records_version");
  return { data: parsed, details: settings?.details ? parseDetails(settings.details) : localDetails(owner), extras: !notReady };
}

async function pull() {
  const mine = generation;
  const before = writes;
  if (offline()) {
    if (cache) account = { ...account, offline: true };
    else if (!showCopy()) account = { ...account, offline: true, gate: "open", problem: "You’re offline, and there is no saved copy of your records on this device." };
    return emit();
  }
  try {
    const owed = await codeOwed();
    if (mine !== generation) return;
    if (owed) {
      cache = details = null;
      removeCopies(localStorage);
      account = { ...account, gate: "code", problem: "" };
      return emit();
    }
    if (account.gate !== "open") {
      account = { ...account, gate: "open" };
      emit();
    }
  } catch {
    if (mine !== generation) return;
    // Fail closed: if it cannot be told whether a code is needed, show nothing. An open app stays open.
    if (account.gate !== "open") {
      account = { ...account, gate: "error" };
      return emit();
    }
  }
  try {
    const loaded = await fetchData(account.userId);
    if (mine !== generation || before !== writes) return;
    cache = loaded.data;
    details = loaded.details;
    account = { ...account, problem: "", extras: loaded.extras, offline: false };
    saveCopy(localStorage, account.userId, loaded.data, loaded.details);
    emit();
    catchUp();
    return;
  } catch {
    if (mine !== generation) return;
    // Connected to a network that leads nowhere counts as offline too.
    if (!cache && !showCopy()) account = { ...account, problem: "Your records could not be loaded. Check your connection, then reload the page." };
  }
  emit();
}

/** Creates the copies of repeating tasks and invoices that have become due. */
function catchUp() {
  if (!cache || blocked() || (account.userId && !account.extras)) return;
  const changes = dueCopies(cache);
  if (changes.length) commit(changes);
}

function switchTo(userId: string, email: string) {
  if (account.known && userId === account.userId) {
    // For example the code was entered in another tab.
    if (account.gate === "code") void pull();
    return;
  }
  const changed = account.known;
  generation++;
  let guest = false;
  try {
    if (userId) localStorage.removeItem(GUEST);
    else guest = localStorage.getItem(GUEST) === "1";
  } catch {
    // storage blocked: the sign-in screen is simply shown again next visit
  }
  account = { known: true, userId, email, problem: "", guest, recovering: false, gate: userId ? "checking" : "open", extras: true, offline: offline() };
  if (userId) removeCopies(localStorage, userId); // never keep another account's records
  cache = userId ? null : loadLocal();
  details = userId ? null : localDetails("");
  if (changed) userListeners.forEach((l) => l());
  emit();
  if (userId) void pull();
  else catchUp();
}

if (typeof window !== "undefined") {
  // Deferred: calling the database from inside this callback can lock up the sign-in library.
  supabase.auth.onAuthStateChange((event, session) =>
    setTimeout(() => {
      // Offline, an expired session cannot be renewed, but the person has not signed out.
      const kept = !session && event === "INITIAL_SESSION" && offline() ? storedUser() : null;
      if (event === "SIGNED_OUT") removeCopies(localStorage);
      switchTo(session?.user.id ?? kept?.id ?? "", session?.user.email ?? kept?.email ?? "");
      // The visitor came from a "forgot password" email: ask for the new password.
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    }, 0),
  );
  // Pick up changes made on another device when the visitor comes back.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !account.known) return;
    if (account.userId) void queue.then(pull);
    else catchUp();
  });
  window.addEventListener("offline", () => {
    account = { ...account, offline: true };
    emit();
  });
  window.addEventListener("online", () => {
    account = { ...account, offline: false };
    emit();
    if (account.userId) void queue.then(pull);
    else catchUp();
  });
  window.addEventListener("storage", (e) => {
    if (account.known && !account.userId && (e.key === KEY || e.key === null)) {
      cache = loadLocal();
      emit();
    }
  });
}

function storedUser(): { id: string; email: string } | null {
  try {
    const user = JSON.parse(localStorage.getItem(SESSION) ?? "null")?.user;
    return user?.id ? { id: user.id, email: user.email ?? "" } : null;
  } catch {
    return null;
  }
}

/** Signs out on this device and removes the offline copy. */
export async function signOut() {
  if (offline()) return alert("You’re offline. Reconnect to sign out.");
  removeCopies(localStorage);
  await supabase.auth.signOut({ scope: "local" });
}

/** Try again after a code was accepted, or after the check could not be made. */
export function recheck() {
  account = { ...account, gate: "checking" };
  emit();
  return pull();
}

export function setRecovering(recovering: boolean) {
  account = { ...account, recovering };
  emit();
}

export function continueAsGuest() {
  try {
    localStorage.setItem(GUEST, "1");
  } catch {
    // storage blocked: still let them in for this visit
  }
  account = { ...account, guest: true };
  emit();
}

/** Back to the sign-in screen, from using Salment without an account. */
export function leaveGuest() {
  try {
    localStorage.removeItem(GUEST);
  } catch {
    // storage blocked: the change below still shows the sign-in screen
  }
  account = { ...account, guest: false };
  emit();
}

const skipKey = () => `salment:skip:${account.userId}`;

/** What was added in this browser without an account, if a signed-in account is still empty. */
export function guestRecords(): Data | null {
  if (!account.userId || !cache || hasRecords(cache)) return null;
  try {
    if (localStorage.getItem(skipKey())) return null;
    const own = ownRecords(loadLocal());
    return hasRecords(own) ? own : null;
  } catch {
    return null;
  }
}

/** Copies them into the account. False if that failed, and they stay in the browser. */
export async function copyGuestRecords(): Promise<boolean> {
  const own = guestRecords();
  if (!own) return false;
  const mine = generation;
  const next = retireNumbers(cache!, own); // the account's own deleted numbers stay retired
  try {
    await push({ ...emptyData(), retired: cache!.retired }, next, account.extras);
  } catch {
    return false;
  }
  if (mine !== generation) return false;
  writes++;
  cache = account.extras ? next : { ...next, tasks: [], products: [], invoices: [], expenses: [] };
  const kept = account.extras || (!own.retired.length && EXTRA_KINDS.every((k) => !own[`${k}s`].length)); // else they stay in the browser too
  const guestDetails = localDetails("");
  if (details && !hasDetails(details) && hasDetails(guestDetails)) await saveDetails(guestDetails);
  try {
    if (kept) localStorage.removeItem(KEY);
  } catch {
    // storage blocked: the account is no longer empty, so they are not offered again
  }
  emit();
  return true;
}

export function skipGuestRecords() {
  try {
    localStorage.setItem(skipKey(), "1");
  } catch {
    // storage blocked: the offer simply shows again
  }
  emit();
}

/** False once the visitor has turned the agent off: nothing may then be sent to the AI. */
export const aiOn = () => !details?.agentOff;
/** False for a signed-in account whose database cannot yet hold tasks, products, invoices and expenses. */
export const extrasReady = () => account.extras;

export function getData(): Data {
  return cache ?? emptyData();
}

/** Resolves once it is known who is signed in and their records have loaded. False if they could not be. */
export function ready(): Promise<boolean> {
  return new Promise((resolve) => {
    const check = () => {
      if (!account.known || (!cache && !account.problem)) return false;
      listeners.delete(check);
      resolve(!!cache);
      return true;
    };
    if (!check()) listeners.add(check);
  });
}

async function push(before: Data, after: Data, extras: boolean) {
  // Everything saved goes in one request, so an invoice and the stock it changes are saved together or not at all.
  const { rows, gone } = rowChanges(before, after, extras);
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from("records").upsert(rows.slice(i, i + 500), { onConflict: "user_id,id" });
    if (error) throw error;
  }
  for (let i = 0; i < gone.length; i += 100) {
    const { error } = await supabase.from("records").delete().in("id", gone.slice(i, i + 100));
    if (error) throw error;
  }
  if (before.currency !== after.currency) {
    const { error } = await supabase.from("settings").upsert({ currency: after.currency }, { onConflict: "user_id" });
    if (error) throw error;
  }
}

/** Where the details ended up: the account, only this browser, or nowhere. */
export async function saveDetails(next: Details): Promise<"account" | "browser" | "failed"> {
  const owner = account.userId;
  const before = details;
  if (blocked()) {
    details = before;
    alert(OFFLINE);
    return "failed";
  }
  details = next;
  writes++;
  emit();
  let where: "account" | "browser" | "failed" = keepDetails(owner, next) ? "browser" : "failed";
  if (owner) {
    const { error } = await supabase.from("settings").upsert({ details: next }, { onConflict: "user_id" });
    if (!error) {
      where = "account";
      try {
        localStorage.removeItem(detailsKey(owner));
      } catch {
        // storage blocked: there was no local copy to remove
      }
    } else if (error.code !== "PGRST204" && error.code !== "42703") {
      where = "failed"; // anything but "the database has no place for this yet"
    }
  }
  if (where !== "failed" && owner === account.userId && cache) saveCopy(localStorage, owner, cache, next);
  if (where === "failed" && owner === account.userId) {
    details = before;
    emit();
  }
  return where;
}

/** Resolves when everything saved so far has reached the account. False if something did not. */
export function saved(): Promise<boolean> {
  const before = failures;
  return queue.then(() => failures === before);
}

/** Makes a change. `refused` says at once why it was not made; `done` why an account did not take it. */
function write(wanted: Data): { refused: string; done: Promise<string> } {
  const refused = refusal({ loaded: !!cache, userId: account.userId, offline: account.offline || offline(), extras: account.extras }, wanted);
  if (refused) return { refused, done: Promise.resolve(refused) };
  const before = cache!;
  const next = retireNumbers(before, wanted);
  let done = Promise.resolve("");
  cache = next;
  if (!account.userId) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      alert("Your browser would not save this change. Storage may be full or blocked, so it will be lost when you close the page.");
    }
  } else {
    const at = ++writes;
    const mine = generation;
    const extras = account.extras;
    done = queue
      .then(async () => {
        if (mine !== generation) return "";
        await push(before, next, extras);
        if (mine === generation && details) saveCopy(localStorage, account.userId, next, details);
        return "";
      })
      .catch(async (error) => {
        failures++;
        // Take the change back off the screen, unless something newer has been done since.
        if (mine === generation && writes === at) cache = before;
        writes++;
        emit();
        await pull();
        return failureReason(error);
      });
    queue = done;
  }
  emit();
  return { refused: "", done };
}

/** False if nothing was changed. Says why in a message box. */
export function setData(next: Data): boolean {
  const { refused, done } = write(next);
  if (refused) alert(refused);
  else void done.then((problem) => problem && alert(problem));
  return !refused;
}

/** For a form that shows the problem itself: "" once saved, else why it was not. */
export function saveChanges(changes: Change[]): Promise<string> {
  const { refused, done } = write(applyChanges(getData(), changes));
  return refused ? Promise.resolve(refused) : done;
}

export const commit = (changes: Change[]) => setData(applyChanges(getData(), changes));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Called when someone signs in or out. */
export const onUserChange = (listener: () => void) => void userListeners.add(listener);

let offer: Data | null = null;
let offerKey = "";
/** React needs the same object back until something really changes. */
function offered() {
  const next = guestRecords();
  const key = next ? account.userId + JSON.stringify(next) : "";
  if (key !== offerKey) [offer, offerKey] = [next, key];
  return offer;
}
export const useGuestRecords = () => useSyncExternalStore<Data | null>(subscribe, offered, () => null);

export const useDetails = () => useSyncExternalStore<Details | null>(subscribe, () => details, () => null);
/** null while rendering on the server and until the records have loaded. */
export const useData = () => useSyncExternalStore<Data | null>(subscribe, () => cache, () => null);
export const useAccount = () => useSyncExternalStore(subscribe, () => account, () => unknown);
