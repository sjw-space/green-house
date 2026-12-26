"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import type { OrchidGroup } from "@/entities/farm/types";
import { useWorkRecordInvalidation } from "@/features/work-record";
import { farmQueryKeys } from "@/entities/farm/model/farmQueryKeys";
import { normalizeCellRange } from "../lib/orchidManagementUtils";
import { useBedViewport } from "../model/useBedViewport";
import { useOrchidManagementMap } from "../model/useOrchidManagementMap";
import { useOrchidMultiSelection } from "../model/useOrchidMultiSelection";
import type {
  MapCellRangePick,
  OrchidManagementMapProps,
} from "../model/types";
import { backLayers } from "@/shared/lib/backLayers";

const VARIETY_COLOR_STORAGE_KEY =
  "orchid-management:distinguish-variety-colors";
const VARIETY_COLOR_CHANGE_EVENT =
  "orchid-management:distinguish-variety-colors-change";

/**
 * Screen state of 난 묶음 관리 shared by the desktop map and the phone screen:
 * bed viewport, selection, multi-selection, map range picking and dialog presets.
 */
export function useOrchidManagementScreen({
  initialSelectedOrchidGroupId,
  initialSelectedPhysicalBedId,
  initialSelectedBedZoneId,
  initialSearchFilters,
  initialViewport,
  initialBedOrder,
}: OrchidManagementMapProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const bedViewport = useBedViewport(initialViewport, initialBedOrder);
  const currentBedOrder = bedViewport.bedOrder[bedViewport.startBedIndex];
  const navigationHouse = useMemo(
    () => ({
      id: currentBedOrder?.houseId ?? 0,
      number: currentBedOrder?.houseNumber ?? 0,
      name: "전체 농장",
      memo: null,
      physicalBeds: bedViewport.loadedBeds,
    }),
    [bedViewport.loadedBeds, currentBedOrder],
  );
  const scopedHouse = useMemo(
    () => ({ ...navigationHouse, physicalBeds: bedViewport.visibleBeds }),
    [bedViewport.visibleBeds, navigationHouse],
  );
  const orchidManagement = useOrchidManagementMap(
    scopedHouse,
    navigationHouse,
    initialSelectedOrchidGroupId,
    initialSelectedPhysicalBedId ?? null,
    initialSelectedBedZoneId ?? null,
    initialSearchFilters,
  );
  const { invalidateWorkData } = useWorkRecordInvalidation();
  const multiSelection = useOrchidMultiSelection(navigationHouse);
  const selectedHistoryHouse = useMemo(() => {
    if (orchidManagement.selection?.type !== "HOUSE") return null;
    const selectedHouseId = orchidManagement.selection.houseId;
    const physicalBeds = bedViewport.loadedBeds.filter(
      (bed) => bed.houseId === selectedHouseId,
    );
    return {
      ...navigationHouse,
      id: selectedHouseId,
      number: physicalBeds[0]?.houseNumber ?? 0,
      name: `${physicalBeds[0]?.houseNumber ?? ""}동`,
      physicalBeds,
    };
  }, [bedViewport.loadedBeds, navigationHouse, orchidManagement.selection]);
  const historyHouse = selectedHistoryHouse ?? scopedHouse;
  const [showScale, setShowScale] = useState(true);
  const [actualPlacement, setActualPlacement] = useState(false);
  const [correctionOperationId, setCorrectionOperationId] = useState<
    number | null
  >(null);
  const [showBulkCorrection, setShowBulkCorrection] = useState(false);
  const [reconciliationGroup, setReconciliationGroup] = useState<
    import("@/entities/farm/types").OrchidGroup | null
  >(null);
  const [workRegistrationPreset, setWorkRegistrationPreset] = useState<{
    orchidGroupIds: number[];
    workTypeCode?: string;
  } | null>(null);
  const [searchGroupOrchidGroupIds, setSearchGroupOrchidGroupIds] =
    useState<Set<number> | null>(null);
  const distinguishVarietyColors = useSyncExternalStore(
    subscribeVarietyColorPreference,
    getVarietyColorPreference,
    getServerVarietyColorPreference,
  );
  const [mapCellRangePick, setMapCellRangePick] = useState<MapCellRangePick>({
    active: false,
    completed: false,
    excludeOrchidGroupId: null,
    targetBedZoneId: null,
    startCell: null,
    endCell: null,
    version: 0,
  });
  function toggleVarietyColors() {
    const next = !distinguishVarietyColors;
    window.localStorage.setItem(VARIETY_COLOR_STORAGE_KEY, String(next));
    window.dispatchEvent(new Event(VARIETY_COLOR_CHANGE_EVENT));
  }

  function openWorkRegistration(
    orchidGroupIds: number[],
    workTypeCode?: string,
  ) {
    if (orchidGroupIds.length === 0) return;
    clearMapCellRangePick();
    setShowBulkCorrection(false);
    orchidManagement.actions.cancelMutation();
    setWorkRegistrationPreset({ orchidGroupIds, workTypeCode });
  }

  function startMapCellRangePick({
    targetBedZoneId,
    excludeOrchidGroupId,
  }: {
    endCell: string;
    excludeOrchidGroupId?: number | null;
    maxCell: number;
    startCell: string;
    targetBedZoneId: number | null;
  }) {
    const nextExcludeOrchidGroupId = excludeOrchidGroupId ?? null;
    setMapCellRangePick((current) => {
      const sameTarget =
        (targetBedZoneId == null ||
          current.targetBedZoneId === targetBedZoneId) &&
        current.excludeOrchidGroupId === nextExcludeOrchidGroupId;

      if (current.active && sameTarget) {
        return {
          active: false,
          completed: false,
          excludeOrchidGroupId: null,
          targetBedZoneId: null,
          startCell: null,
          endCell: null,
          version: current.version + 1,
        };
      }

      return {
        active: true,
        completed: false,
        excludeOrchidGroupId: nextExcludeOrchidGroupId,
        targetBedZoneId,
        startCell: null,
        endCell: null,
        version: current.version + 1,
      };
    });
  }

  function syncMapCellRangePick({
    endCell,
    excludeOrchidGroupId,
    maxCell,
    startCell,
    targetBedZoneId,
  }: {
    endCell: string;
    excludeOrchidGroupId?: number | null;
    maxCell: number;
    startCell: string;
    targetBedZoneId: number;
  }) {
    const range = normalizeCellRange(startCell, endCell, maxCell);
    setMapCellRangePick((current) => ({
      active: true,
      completed: true,
      excludeOrchidGroupId: excludeOrchidGroupId ?? null,
      targetBedZoneId,
      startCell: range.startCell,
      endCell: range.endCell,
      version: current.version + 1,
    }));
  }

  const clearMapCellRangePick = useCallback(() => {
    setMapCellRangePick((current) => ({
      active: false,
      completed: false,
      excludeOrchidGroupId: null,
      targetBedZoneId: null,
      startCell: null,
      endCell: null,
      version: current.version + 1,
    }));
  }, []);

  const selectOrchidGroupOnMap =
    orchidManagement.actions.selectOrchidGroupOnMap;
  const handleSelectOrchidGroup = useCallback(
    (orchidGroupId: number) => {
      clearMapCellRangePick();
      if (multiSelection.enabled) {
        multiSelection.toggleOrchidGroup(orchidGroupId);
        return;
      }
      selectOrchidGroupOnMap(orchidGroupId);
    },
    [clearMapCellRangePick, multiSelection, selectOrchidGroupOnMap],
  );

  function pickMapCellRange(bedZoneId: number, cell: number) {
    setMapCellRangePick((current) => {
      if (!current.active) {
        return current;
      }
      const targetBedZoneId = current.targetBedZoneId ?? bedZoneId;
      if (targetBedZoneId !== bedZoneId && !current.completed) {
        return current;
      }

      if (
        current.startCell == null ||
        current.completed ||
        (current.endCell != null && current.startCell !== current.endCell)
      ) {
        return {
          ...current,
          completed: false,
          targetBedZoneId: bedZoneId,
          startCell: cell,
          endCell: cell,
          version: current.version + 1,
        };
      }

      return {
        active: true,
        completed: true,
        excludeOrchidGroupId: current.excludeOrchidGroupId,
        targetBedZoneId,
        startCell: Math.min(current.startCell, cell),
        endCell: Math.max(current.startCell, cell),
        version: current.version + 1,
      };
    });
  }

  /** Selects an orchid group that may sit outside the loaded beds and shows its bed. */
  function selectSearchResult(orchidGroup: OrchidGroup) {
    clearMapCellRangePick();
    const targetBed = bedViewport.bedOrder.find(
      (bed) =>
        bed.houseId === orchidGroup.houseId &&
        bed.number === orchidGroup.physicalBedNumber,
    );
    if (targetBed && !bedViewport.visibleBedIds.includes(targetBed.id)) {
      bedViewport.actions.goToBed(targetBed.id);
    }
    orchidManagement.actions.moveToOrchidGroup(orchidGroup);
  }

  function goToHouse(houseId: number) {
    bedViewport.actions.goToHouse(houseId);
    orchidManagement.actions.selectHouse(houseId);
  }

  function refreshAfterWork() {
    orchidManagement.actions.invalidateHistory();
    void invalidateWorkData();
    void queryClient.invalidateQueries({
      queryKey: farmQueryKeys.status.viewports,
    });
    backLayers().afterClosing(() => router.refresh());
  }

  return {
    bedViewport,
    currentBedOrder,
    navigationHouse,
    scopedHouse,
    orchidManagement,
    multiSelection,
    historyHouse,
    showScale,
    setShowScale,
    actualPlacement,
    setActualPlacement,
    correctionOperationId,
    setCorrectionOperationId,
    showBulkCorrection,
    setShowBulkCorrection,
    reconciliationGroup,
    setReconciliationGroup,
    workRegistrationPreset,
    setWorkRegistrationPreset,
    searchGroupOrchidGroupIds,
    setSearchGroupOrchidGroupIds,
    distinguishVarietyColors,
    mapCellRangePick,
    toggleVarietyColors,
    openWorkRegistration,
    startMapCellRangePick,
    syncMapCellRangePick,
    clearMapCellRangePick,
    handleSelectOrchidGroup,
    pickMapCellRange,
    selectSearchResult,
    goToHouse,
    refreshAfterWork,
  };
}

export type OrchidManagementScreen = ReturnType<
  typeof useOrchidManagementScreen
>;

function subscribeVarietyColorPreference(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(VARIETY_COLOR_CHANGE_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(VARIETY_COLOR_CHANGE_EVENT, onStoreChange);
  };
}

function getServerVarietyColorPreference() {
  return false;
}

function getVarietyColorPreference() {
  return window.localStorage.getItem(VARIETY_COLOR_STORAGE_KEY) === "true";
}
