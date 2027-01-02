"use client";

import { useRef } from "react";
import {
  climbSelection,
  findSelectionPath,
  isSecondClick,
  type FirstClick,
  type MapClick,
  type SelectionPath,
} from "../lib/selectionPath";
import type { OrchidSelection } from "../model/types";
import type { OrchidManagementScreen } from "./useOrchidManagementScreen";

type BeforeClick = {
  selection: OrchidSelection | null;
  path: SelectionPath | null;
  /** False while clicks mean something else: picking several groups or cells, or a form is open. */
  climbs: boolean;
};

/**
 * Clicks on the plan of beds: one selects the group or the zone under the pointer at once, and a
 * second one climbs to the zone, bed and house (docs/05-ui-guide.md).
 */
export function useMapClicks(screen: OrchidManagementScreen) {
  const firstClickRef = useRef<FirstClick<BeforeClick> | null>(null);
  const { orchidManagement, multiSelection, navigationHouse } = screen;

  function handleClick(
    clicked: OrchidSelection,
    { detail, timeStamp }: MapClick,
    selectOnce: () => void,
  ) {
    const click = {
      key: JSON.stringify(clicked),
      detail,
      timeStamp,
    };
    const first = firstClickRef.current;
    if (first?.before.climbs && isSecondClick(first, click)) {
      firstClickRef.current = null;
      const path = findSelectionPath(navigationHouse, clicked);
      if (path)
        orchidManagement.actions.selectOnPath(
          climbSelection(path, first.before),
        );
      return;
    }
    firstClickRef.current = {
      ...click,
      before: {
        selection: orchidManagement.selection,
        path: orchidManagement.selectionPath,
        climbs:
          !multiSelection.enabled &&
          !screen.mapCellRangePick.active &&
          orchidManagement.mutationMode == null &&
          !(
            screen.correctionOperationId != null &&
            orchidManagement.selectedOrchidGroup
          ),
      },
    };
    selectOnce();
  }

  return {
    clickOrchidGroup: (orchidGroupId: number, click: MapClick) =>
      handleClick({ type: "ORCHID_GROUP", orchidGroupId }, click, () =>
        screen.handleSelectOrchidGroup(orchidGroupId),
      ),
    clickEmptyCell: (bedZoneId: number, click: MapClick) =>
      handleClick({ type: "BED_ZONE", bedZoneId }, click, () => {
        screen.clearMapCellRangePick();
        orchidManagement.actions.selectBedZone(bedZoneId);
      }),
  };
}
