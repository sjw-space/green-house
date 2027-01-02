"use client";

import { useSyncExternalStore } from "react";
import { parseStoredChoice } from "./storedChoice";

const CHANGE_EVENT = "greenhouse-stored-choice-change";
/** Without storage a choice still holds until the page is loaded again. */
const memory = new Map<string, string>();

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function read(key: string) {
  const kept = memory.get(key);
  if (kept !== undefined) return kept;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** How a screen is shown, kept on this device: it is the same after other screens and next time. */
export function useStoredChoice<T extends string>(
  key: string,
  choices: readonly T[],
  fallback: T,
) {
  const value = useSyncExternalStore(
    subscribe,
    () => parseStoredChoice(read(key), choices, fallback),
    () => fallback,
  );
  return [value, (next: T) => write(key, next)] as const;
}

const FLAGS = ["true", "false"] as const;

/** `useStoredChoice` for something that is on or off. */
export function useStoredFlag(key: string, fallback: boolean) {
  const [value, setValue] = useStoredChoice(key, FLAGS, `${fallback}`);
  return [
    value === "true",
    (next: boolean) => setValue(next ? "true" : "false"),
  ] as const;
}
