"use client";
// Each visitor's records live only in this browser's localStorage.
import { useSyncExternalStore } from "react";
import { applyChanges, parseData } from "./data";
import { exampleData } from "./examples";
import { Change, Data } from "./types";

const KEY = "salment:v1";
let cache: Data | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Data {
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

export function getData(): Data {
  return (cache ??= load());
}

export function setData(next: Data) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    alert("Your browser would not save this change. Storage may be full or blocked, so it will be lost when you close the page.");
  }
  emit();
}

export const commit = (changes: Change[]) => setData(applyChanges(getData(), changes));

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** null while rendering on the server and during hydration. */
export const useData = () => useSyncExternalStore<Data | null>(subscribe, getData, () => null);
