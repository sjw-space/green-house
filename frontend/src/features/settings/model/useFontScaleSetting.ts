"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_FONT_SCALE,
  FONT_SCALE_STORAGE_KEY,
  normalizeFontScale,
  readStoredFontScale,
} from "../lib/fontScale";

const FONT_SCALE_CHANGE_EVENT = "greenhouse-font-scale-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(FONT_SCALE_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(FONT_SCALE_CHANGE_EVENT, onChange);
  };
}

function getSnapshot() {
  return readStoredFontScale(
    window.localStorage.getItem(FONT_SCALE_STORAGE_KEY),
  );
}

// The server cannot read the browser's saved value; the client takes over after hydration.
function getServerSnapshot() {
  return DEFAULT_FONT_SCALE;
}

function saveFontScale(value: number) {
  const scale = normalizeFontScale(value);
  document.documentElement.style.setProperty("--font-scale", String(scale));
  window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(scale));
  window.dispatchEvent(new Event(FONT_SCALE_CHANGE_EVENT));
}

export function useFontScaleSetting() {
  const fontScale = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  return {
    fontScale,
    updateFontScale: saveFontScale,
    resetFontScale: () => saveFontScale(DEFAULT_FONT_SCALE),
  };
}
