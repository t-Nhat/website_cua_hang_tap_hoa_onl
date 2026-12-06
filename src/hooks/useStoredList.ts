"use client";

import { useMemo, useSyncExternalStore } from "react";

const eventName = "nhungoc:storage";
const empty = "[]";
const unsaved = new Map<string, string>();

function read(key: string) {
  if (unsaved.has(key)) return unsaved.get(key) ?? empty;
  try {
    return localStorage.getItem(key) ?? empty;
  } catch {
    return empty;
  }
}

function parse<T>(value: string, isItem: (item: unknown) => item is T): T[] {
  try {
    const items: unknown = JSON.parse(value);
    return Array.isArray(items) ? items.filter(isItem) : [];
  } catch {
    return [];
  }
}

export function useStoredList<T>(key: string, isItem: (item: unknown) => item is T) {
  const store = useMemo(() => ({
    subscribe(callback: () => void) {
      function onStorage(event: StorageEvent) {
        if (event.key === key || event.key === null) callback();
      }
      window.addEventListener("storage", onStorage);
      window.addEventListener(eventName, callback);
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(eventName, callback);
      };
    },
    snapshot: () => read(key),
    serverSnapshot: () => empty,
    update(change: (current: T[]) => T[]) {
      const next = JSON.stringify(change(parse(read(key), isItem)));
      try {
        localStorage.setItem(key, next);
        unsaved.delete(key);
      } catch {
        unsaved.set(key, next);
      }
      window.dispatchEvent(new Event(eventName));
    },
  }), [key, isItem]);
  const snapshot = useSyncExternalStore(store.subscribe, store.snapshot, store.serverSnapshot);
  return [useMemo(() => parse(snapshot, isItem), [snapshot, isItem]), store.update] as const;
}
