"use client";

import { useSyncExternalStore } from "react";
import { MOBILE_LAYOUT_QUERY } from "@/shared/config/mobileLayout";
import { useMobileLayoutGuess } from "@/shared/runtime/RuntimeContext";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(MOBILE_LAYOUT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Whether the phone layout applies. The server render and hydration use a guess from the user
 * agent (null when it cannot tell); the browser's width then decides.
 *
 * For screens whose phone version works differently (`ui/mobile/`): mount only the version that
 * applies, so heavy screens are not drawn and queried twice. Show a loading state while null.
 * Plain size changes belong in CSS (`max-lg:`), not here.
 */
export function useMobileLayout(): boolean | null {
  const guess = useMobileLayoutGuess();
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(MOBILE_LAYOUT_QUERY).matches,
    () => guess,
  );
}
