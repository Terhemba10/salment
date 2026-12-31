// A read-only copy of a signed-in account's records, for looking at them without internet.
// Each account has its own key, and copies are removed on sign-out.
import { parseData } from "./data";
import { Details, parseDetails } from "./details";
import { Data } from "./types";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
const PREFIX = "salment:offline:";

export function saveCopy(store: Store, userId: string, data: Data, details: Details) {
  if (!userId) return;
  try {
    store.setItem(PREFIX + userId, JSON.stringify({ userId, data, details }));
  } catch {
    store.removeItem(PREFIX + userId); // too big or blocked: better none than an old one
  }
}

export function readCopy(store: Store, userId: string): { data: Data; details: Details } | null {
  if (!userId) return null;
  try {
    const saved = JSON.parse(store.getItem(PREFIX + userId) ?? "null");
    const data = saved?.userId === userId ? parseData(saved.data) : null;
    return data ? { data, details: parseDetails(saved.details) } : null;
  } catch {
    return null;
  }
}

/** Removes every account's copy, except one that is to be kept. */
export function removeCopies(store: Store, keep = "") {
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k): k is string => !!k?.startsWith(PREFIX));
  for (const k of keys) if (k !== PREFIX + keep) store.removeItem(k);
}
