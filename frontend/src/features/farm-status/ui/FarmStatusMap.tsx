"use client";

import { useMemo, useState } from "react";
import type { HouseStatusSummary, OrchidGroup } from "@/entities/farm/types";
import { useSearchParams } from "next/navigation";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import {
  readColorMode,
  readLayoutMode,
  writeColorMode,
  writeLayoutMode,
} from "../lib/farmStatusUrl";
import {
  useFarmStatusMap,
  type FarmStatusScreen,
} from "../model/useFarmStatusMap";
import type { FarmStatusMapProps, FarmStatusView } from "../model/types";
import { Button } from "@/shared/ui/primitives/button";
import { InlineError } from "@/shared/ui/InlineError";
import FarmMapCanvas from "./components/FarmMapCanvas";
import { FarmSelectionSummary } from "./components/FarmSelectionSummary";
import { FarmStatusSearchPanel } from "./components/FarmStatusSearchPanel";
import { MobileFarmStatus } from "./mobile/MobileFarmStatus";

export function FarmStatusMap(props: FarmStatusMapProps) {
  const { mapData } = props;
  const houses = useMemo(() => hydrateMapHouses(mapData), [mapData]);
  // The state lives here so the selection survives a tablet rotating across the phone breakpoint.
  const map = useFarmStatusMap({
    ...props,
    mapData: { ...mapData, houses },
  });
  const searchParams = useSearchParams();
  const writeParams = useUrlSearchParamsWriter();
  const mobile = useMobileLayout();
  const view: FarmStatusView = {
    colorMode: readColorMode(searchParams),
    houses,
    layoutMode: readLayoutMode(searchParams),
    onColorModeChange: (mode) =>
      writeParams((params) => writeColorMode(params, mode)),
    onLayoutModeChange: (mode) =>
      writeParams((params) => writeLayoutMode(params, mode)),
  };

  if (mobile === null) return null;
  return mobile ? (
    <MobileFarmStatus map={map} view={view} />
  ) : (
    <DesktopFarmStatus map={map} view={view} />
  );
}

function DesktopFarmStatus({
  map,
  view,
}: {
  map: FarmStatusScreen;
  view: FarmStatusView;
}) {
  const { houses } = view;
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelPinned, setPanelPinned] = useState(false);

  return (
    // `isolate`: the high z-index of the map and its panels stays below the windows.
    // `data-flush` drops the space that the app leaves around a page (globals.css).
    <div data-flush className="relative isolate h-full min-h-0 overflow-hidden">
      <FarmMapCanvas
        colorMode={view.colorMode}
        detailPanelOpen={panelOpen}
        layoutMode={view.layoutMode}
        onColorModeChange={view.onColorModeChange}
        onLayoutModeChange={view.onLayoutModeChange}
        filterMatches={map.filterMatches}
        houses={houses}
        hasActiveSearch={map.hasActiveSearch}
        selectedBedZoneId={map.selectedBedZoneId}
        selectedHouseId={map.selectedHouseId}
        selectedPhysicalBedId={map.selectedPhysicalBedId}
        selectedOrchidGroup={map.selectedOrchidGroup}
        selectedTarget={map.selectedTarget}
        zoomData={map.zoomData}
        zoomLevel={map.zoomLevel}
        onReset={() => {
          map.resetToFarm();
          if (!panelPinned) {
            setPanelOpen(false);
          }
        }}
        onSelectBedZone={(zone) => {
          setPanelOpen(true);
          void map.handleSelectBedZone(zone);
        }}
        onSelectHouse={(house) => {
          setPanelOpen(true);
          void map.handleSelectHouse(house);
        }}
        onSelectOrchidGroup={(group) => {
          setPanelOpen(true);
          void map.handleSelectOrchidGroup(group);
        }}
        onSelectPhysicalBed={(bed) => {
          setPanelOpen(true);
          void map.handleSelectPhysicalBed(bed);
        }}
        onZoomIn={() => void map.handleZoomIn()}
        onZoomOut={map.handleZoomOut}
        notice={
          map.errorMessage ? (
            <InlineError className="w-max max-w-full">
              {map.errorMessage}
            </InlineError>
          ) : null
        }
        search={
          <FarmStatusSearchPanel
            currentSelectedOrchidGroupId={
              map.selectedOrchidGroup?.orchidGroupId ?? null
            }
            filters={map.searchFilters}
            hasActiveSearch={map.hasActiveSearch}
            loading={map.searchLoading}
            groupError={map.searchGroupError}
            groupLoading={map.searchGroupLoading}
            groupSelectionPending={map.searchGroupSelectionPending}
            groups={map.searchGroups}
            results={map.searchResults}
            selectedGroupKey={map.selectedSearchGroupKey}
            onClear={map.clearSearch}
            onSelectGroup={(group) => {
              setPanelOpen(true);
              void map.handleSelectSearchGroup(group);
            }}
            onSelectResult={(orchidGroup) => {
              setPanelOpen(true);
              void map.handleSelectSearchResult(orchidGroup);
            }}
            onUpdateFilter={map.updateSearchFilter}
          />
        }
      />

      {panelOpen ? (
        <FarmSelectionSummary
          pinned={panelPinned}
          selection={map.selection}
          selectedHouse={map.selectedHouse}
          selectedOrchidGroup={map.selectedOrchidGroup}
          onBackToList={map.clearSelectedOrchidGroup}
          onClose={() => setPanelOpen(false)}
          onSelectOrchidGroup={map.handleSelectOrchidGroup}
          onTogglePin={() => setPanelPinned((current) => !current)}
        />
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="absolute right-4 bottom-4 z-[1100]"
          onClick={() => setPanelOpen(true)}
        >
          선택 요약 열기
        </Button>
      )}
    </div>
  );
}

function hydrateMapHouses(mapData: FarmStatusMapProps["mapData"]) {
  const groupsByZone = new Map<number, OrchidGroup[]>();
  const houseById = new Map(
    mapData.houses.map((house) => [house.houseId, house]),
  );

  mapData.orchidGroups.forEach((group) => {
    const house = houseById.get(group.houseId);
    const bed = house?.physicalBeds.find(
      (item) => item.id === group.physicalBedId,
    );
    const zone = bed?.bedZones.find((item) => item.id === group.bedZoneId);
    if (!house || !bed || !zone) return;

    const item: OrchidGroup = {
      id: group.orchidGroupId,
      bedZoneId: group.bedZoneId,
      varietyId: group.varietyId,
      varietyColor: group.varietyColor,
      genus: null,
      varietyName: group.varietyName,
      quantity: group.quantity,
      potSize: group.potSize,
      potSizeCode: "UNSPECIFIED",
      ageYear: group.ageYear,
      status: group.status,
      statusCategory: group.statusCategory,
      placementType: null,
      trayCount: null,
      splitPlacementAllowed: false,
      startPosition: group.startPosition,
      endPosition: group.endPosition,
      sortOrder: group.sortOrder,
      memo: null,
      houseId: group.houseId,
      houseNumber: house.houseNumber,
      physicalBedNumber: bed.number,
      bedZoneName: zone.name,
    };
    groupsByZone.set(group.bedZoneId, [
      ...(groupsByZone.get(group.bedZoneId) ?? []),
      item,
    ]);
  });

  return mapData.houses.map<HouseStatusSummary>((house) => ({
    ...house,
    physicalBeds: house.physicalBeds.map((bed) => ({
      ...bed,
      bedZones: bed.bedZones.map((zone) => ({
        ...zone,
        orchidGroups: groupsByZone.get(zone.id) ?? [],
      })),
    })),
  }));
}
