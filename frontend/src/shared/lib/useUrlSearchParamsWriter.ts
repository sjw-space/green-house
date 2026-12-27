"use client";

import { useCallback } from "react";
import { backLayers } from "./backLayers";

export function useUrlSearchParamsWriter() {
  return useCallback(
    (
      updater: (params: URLSearchParams) => void,
      historyMode: "replace" | "push" = "replace",
    ) => {
      const layers = backLayers();
      layers.write(() => {
        const params = new URLSearchParams(window.location.search);
        updater(params);
        const query = params.toString();
        const url = query
          ? `${window.location.pathname}?${query}`
          : window.location.pathname;
        if (historyMode === "push") window.history.pushState(null, "", url);
        else window.history.replaceState(layers.state(), "", url);
      });
    },
    [],
  );
}
