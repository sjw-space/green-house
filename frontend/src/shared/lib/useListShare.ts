"use client";

import { useSyncExternalStore } from "react";
import { parseListShare } from "./listShare";

const CHANGE_EVENT = "greenhouse-list-share-change";
const storageKey = (key: string) => `green-house:list-share:${key}`;

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** The width this device last gave the list of a screen, or null for the screen's own. */
export function useListShare(key: string | undefined) {
  const share = useSyncExternalStore(
    subscribe,
    () => (key ? readListShare(key) : null),
    () => null,
  );
  return [
    share,
    (next: number | null) => key && writeListShare(key, next),
  ] as const;
}

function readListShare(key: string) {
  try {
    return parseListShare(window.localStorage.getItem(storageKey(key)));
  } catch {
    return null;
  }
}

function writeListShare(key: string, share: number | null) {
  try {
    if (share == null) window.localStorage.removeItem(storageKey(key));
    else window.localStorage.setItem(storageKey(key), String(share));
  } catch {
    // Without storage the screen goes back to its own width.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
