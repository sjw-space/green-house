"use client";

import { useEffect, useEffectEvent } from "react";
import { MOBILE_LAYOUT_QUERY } from "@/shared/config/mobileLayout";
import { backLayers } from "./backLayers";

/**
 * While `open`, one back press on a phone calls `onBack` instead of leaving the screen. `onBack`
 * may refuse (saving) or ask first; the layer then stays. `Dialog` and sheets already do this:
 * use it for panels that are not a `Dialog`, and for steps inside one.
 */
export function useBackLayer(open: boolean, onBack: () => void) {
  const back = useEffectEvent(onBack);
  useEffect(() => {
    const layers = backLayers();
    if (open && window.matchMedia(MOBILE_LAYOUT_QUERY).matches)
      return layers.open(() => back());
    layers.tidy();
  }, [open]);
}
