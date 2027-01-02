"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState } from "react";
import type { OrchidGroup } from "@/entities/farm/types";
import { useWorkRecordInvalidation } from "@/features/work-record";
import { farmQueryKeys } from "@/entities/farm/model/farmQueryKeys";
import { useBedViewport } from "../model/useBedViewport";
import { useOrchidManagementMap } from "../model/useOrchidManagementMap";
import { useOrchidMultiSelection } from "../model/useOrchidMultiSelection";
import type {
  CellRange,
  MapCellRangePick,
  OrchidManagementMapProps,
} from "../model/types";
import { backLayers } from "@/shared/lib/backLayers";
import { useStoredFlag } from "@/shared/lib/useStoredChoice";
import { DISCARD_DRAFT_CONFIRM, useConfirm } from "@/shared/ui/confirm";

/** No form is open: a press on the map selects. */
export const NO_CELL_PICK: MapCellRangePick = {
  active: false,
  completed: false,
  excludeOrchidGroupId: null,
  targetBedZoneId: null,
  startCell: null,
  endCell: null,
  version: 0,
};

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
  const [showScale, setShowScale] = useStoredFlag(
    "orchid-management:show-scale",
    true,
  );
  const [actualPlacement, setActualPlacement] = useStoredFlag(
    "orchid-management:actual-placement",
    false,
  );
  const [distinguishVarietyColors, setDistinguishVarietyColors] = useStoredFlag(
    "orchid-management:distinguish-variety-colors",
    false,
  );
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
  const [pickedCells, setPickedCells] = useState(NO_CELL_PICK);
  const formEnteredRef = useRef(false);
  const confirm = useConfirm();
  const { mutationMode, selectedOrchidGroup } = orchidManagement;
  const formOpen =
    mutationMode != null &&
    !(
      showBulkCorrection &&
      multiSelection.enabled &&
      multiSelection.selectedOrchidGroups.length > 0
    ) &&
    !(correctionOperationId != null && selectedOrchidGroup);
  // Cells are picked for as long as the form is open: there is nothing to switch on.
  const mapCellRangePick: MapCellRangePick = formOpen
    ? {
        ...pickedCells,
        active: true,
        excludeOrchidGroupId:
          mutationMode === "EDIT" ? (selectedOrchidGroup?.id ?? null) : null,
      }
    : NO_CELL_PICK;

  function toggleVarietyColors() {
    setDistinguishVarietyColors(!distinguishVarietyColors);
  }

  function openWorkRegistration(
    orchidGroupIds: number[],
    workTypeCode?: string,
  ) {
    if (orchidGroupIds.length === 0) return;
    setShowBulkCorrection(false);
    orchidManagement.actions.cancelMutation();
    setWorkRegistrationPreset({ orchidGroupIds, workTypeCode });
  }

  /** Before a form opens: nothing is picked or entered yet. */
  function startForm() {
    formEnteredRef.current = false;
    setPickedCells((current) => ({
      ...NO_CELL_PICK,
      version: current.version + 1,
    }));
  }

  /** Resolves to whether no form is open any more. Asks before dropping what was entered. */
  async function closeForm() {
    if (mutationMode == null) return true;
    if (orchidManagement.saving) return false;
    if (
      (formEnteredRef.current || pickedCells.startCell != null) &&
      !(await confirm(DISCARD_DRAFT_CONFIRM))
    )
      return false;
    orchidManagement.actions.cancelMutation();
    return true;
  }

  const markFormEntered = useCallback(() => {
    formEnteredRef.current = true;
  }, []);

  /** Shows the cells typed in the form on the map. */
  function syncMapCellRangePick(range: CellRange) {
    setPickedCells((current) => ({
      ...current,
      ...range,
      completed: true,
      version: current.version + 1,
    }));
  }

  const selectOrchidGroupOnMap =
    orchidManagement.actions.selectOrchidGroupOnMap;
  const handleSelectOrchidGroup = useCallback(
    (orchidGroupId: number) => {
      if (multiSelection.enabled) {
        multiSelection.toggleOrchidGroup(orchidGroupId);
        return;
      }
      selectOrchidGroupOnMap(orchidGroupId);
    },
    [multiSelection, selectOrchidGroupOnMap],
  );

  /** The first press is one end and the second the other. Another zone, or a third, starts anew. */
  function pickMapCellRange(bedZoneId: number, cell: number) {
    setPickedCells((current) => {
      const version = current.version + 1;
      const { startCell } = current;
      if (
        current.completed ||
        startCell == null ||
        current.targetBedZoneId !== bedZoneId
      )
        return {
          ...current,
          completed: false,
          targetBedZoneId: bedZoneId,
          startCell: cell,
          endCell: cell,
          version,
        };
      return {
        ...current,
        completed: true,
        startCell: Math.min(startCell, cell),
        endCell: Math.max(startCell, cell),
        version,
      };
    });
  }

  /** Selects an orchid group that may sit outside the loaded beds and shows its bed. */
  function selectSearchResult(orchidGroup: OrchidGroup) {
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
    // While a form is open this only looks for a place in another house.
    if (formOpen) return;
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
    startForm,
    closeForm,
    markFormEntered,
    syncMapCellRangePick,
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
