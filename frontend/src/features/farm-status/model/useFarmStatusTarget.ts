"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  currentHistoryIndex,
  returnToEntry,
} from "@/shared/lib/mobileDetailPanel";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import {
  readTarget,
  targetKey,
  writeTarget,
  type FarmStatusTarget,
} from "../lib/farmStatusUrl";
import type { FarmStatusScreen } from "./useFarmStatusMap";

type MapMoves = {
  showFarm: () => void;
  focusHouse: (houseId: number) => void;
  focusOrchidGroup: (orchidGroupId: number) => void;
};

/**
 * The phone selection lives in the URL: a reload keeps it, and back closes the orchid group,
 * then the panel. The map data follows the URL.
 */
export function useFarmStatusTarget({
  map,
  moves,
}: {
  map: FarmStatusScreen;
  /** Null until the map is on screen; it starts by fitting the whole farm. */
  moves: MapMoves | null;
}) {
  const writeParams = useUrlSearchParamsWriter();
  const search = useSearchParams().toString();
  const target = useMemo(
    () => readTarget(new URLSearchParams(search)),
    [search],
  );
  const key = targetKey(target);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const appliedKey = useRef<string | null>(null);
  /** Set by a tap on the map: what it selects is on screen already. */
  const tappedKey = useRef<string | null>(null);
  const keepView = useRef(false);
  /** History positions the panel and the orchid group were opened from. */
  const panelIndex = useRef<number | null>(null);
  const groupIndex = useRef<number | null>(null);

  useEffect(() => {
    if (!moves || appliedKey.current === key) return;
    appliedKey.current = key;
    if (!target) {
      if (!keepView.current) {
        moves.showFarm();
        map.resetToFarm();
      }
      keepView.current = false;
      return;
    }
    const tapped = tappedKey.current === key;
    tappedKey.current = null;
    void map.showTarget(target).then((houseId) => {
      if (houseId == null || appliedKey.current !== key) return;
      setLoadedKey(key);
      if (tapped && target.type !== "HOUSE") return;
      if (target.orchidGroupId != null && !tapped)
        moves.focusOrchidGroup(target.orchidGroupId);
      else if (target.orchidGroupId == null) moves.focusHouse(houseId);
    });
  }, [key, map, moves, target]);

  function open(next: FarmStatusTarget, { onMap = false } = {}) {
    const opensPanel = target == null;
    const opensGroup =
      next.orchidGroupId != null && target?.orchidGroupId == null;
    if (opensPanel) panelIndex.current = currentHistoryIndex();
    if (opensGroup) groupIndex.current = currentHistoryIndex();
    if (onMap) tappedKey.current = targetKey(next);
    writeParams(
      (params) => writeTarget(params, next),
      opensPanel || opensGroup ? "push" : "replace",
    );
  }

  /** Closes the panel. The map stays where it is unless `showFarm` is set. */
  function close({ showFarm = false } = {}) {
    if (!target) return;
    keepView.current = !showFarm;
    returnToEntry(panelIndex.current, urlWith(null));
  }

  /** From an orchid group back to the list it is in. */
  function closeOrchidGroup() {
    if (!target) return;
    // The list is on the map already; only what the panel shows changes.
    const list = { ...target, orchidGroupId: null };
    tappedKey.current = targetKey(list);
    returnToEntry(groupIndex.current, urlWith(list));
  }

  return {
    target,
    /** The panel may show the map's selection: it belongs to the target's place. */
    ready:
      target != null &&
      loadedKey?.startsWith(`${target.type}:${target.id}:`) === true,
    open,
    close,
    closeOrchidGroup,
  };
}

function urlWith(target: FarmStatusTarget | null) {
  const params = new URLSearchParams(window.location.search);
  writeTarget(params, target);
  const query = params.toString();
  return query
    ? `${window.location.pathname}?${query}`
    : window.location.pathname;
}
