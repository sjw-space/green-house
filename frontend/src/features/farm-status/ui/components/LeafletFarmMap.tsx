"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MapContainer } from "react-leaflet";
import { canvas, CRS, point, type Map as LeafletMap } from "leaflet";
import type {
  BedZone,
  FarmStatusZoomData,
  FarmZoomLevel,
  HouseStatusSummary,
  PhysicalBed,
} from "@/entities/farm/types";
import { FARM_GROUND_COLORS } from "@/shared/config/colors";
import type {
  FarmStatusColorMode,
  FarmStatusFilterMatches,
  FarmStatusLayoutMode,
  SelectedFarmStatusOrchidGroup,
  SelectedTarget,
} from "../../model/types";
import { FarmBackgroundLayer } from "./leaflet-farm-map/FarmBackgroundLayer";
import { FarmHouseFeature } from "./leaflet-farm-map/FarmHouseFeature";
import { FarmMapOverlay } from "./leaflet-farm-map/FarmMapOverlay";
import {
  MapInstanceBridge,
  MapZoomBridge,
} from "./leaflet-farm-map/MapBridges";
import {
  BED_VISIBLE_ZOOM,
  FARM_ACTUAL_PAN_BOUNDS,
  FARM_PAN_BOUNDS,
  getLevelByMapZoom,
  INITIAL_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  ORCHID_VISIBLE_ZOOM,
  WHEEL_PX_PER_ZOOM_LEVEL,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "./leaflet-farm-map/config";
import {
  boundsOf,
  findOrchidGroupCenter,
  getScaledHouseLayout,
  HOUSE_GAPS,
  toLatLng,
  type FarmHouseGeometry,
} from "./leaflet-farm-map/geometry";

/** Moves the phone map from outside it: the screen's own buttons and search results. */
export type FarmMapControls = {
  showFarm: () => void;
  focusHouse: (houseId: number) => void;
  focusOrchidGroup: (orchidGroupId: number) => void;
};

export type LeafletFarmMapProps = {
  colorMode: FarmStatusColorMode;
  detailPanelOpen: boolean;
  filterMatches: FarmStatusFilterMatches;
  hasActiveSearch: boolean;
  houses: HouseStatusSummary[];
  layoutMode: FarmStatusLayoutMode;
  selectedBedZoneId: number | null;
  selectedHouseId: number | null;
  selectedOrchidGroup: SelectedFarmStatusOrchidGroup | null;
  selectedPhysicalBedId: number | null;
  selectedTarget: SelectedTarget | null;
  zoomData: FarmStatusZoomData | null;
  zoomLevel: FarmZoomLevel;
  onReset: () => void;
  onSelectBedZone: (zone: BedZone) => void;
  onSelectHouse: (house: HouseStatusSummary) => void;
  onSelectOrchidGroup: (group: SelectedFarmStatusOrchidGroup) => void;
  onSelectPhysicalBed: (bed: PhysicalBed) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onColorModeChange: (mode: FarmStatusColorMode) => void;
  onLayoutModeChange: (mode: FarmStatusLayoutMode) => void;
  /**
   * `phone` fits the whole farm to the screen, leaves the controls to the screen
   * (`onControlsChange`) and selects a house first when zoomed out.
   */
  variant?: "desktop" | "phone";
  /** Desktop: the search box and what went wrong, in the row over the map. */
  search?: ReactNode;
  notice?: ReactNode;
  onControlsChange?: (controls: FarmMapControls) => void;
};

// Phone screen chrome over the map: the search row on top, the summary panel over the
// lower half (see MobileFarmStatus).
const PHONE_TOP_INSET = 72;
const PHONE_FARM_BOTTOM_INSET = 64;
const PHONE_PANEL_SHARE = 0.5;
/** Narrowest a focused house may be: its beds are wide enough to tap and their names fit. */
const PHONE_HOUSE_MIN_WIDTH = 152;
/** Two lines of text below a house at the farthest zoom, in the units of the map. */
const HOUSE_CARD_HEIGHT = 100;
/** Half of what the selection summary covers: it moves the middle of the free part of the map. */
const SUMMARY_SHIFT = 212;

export default function LeafletFarmMap({
  colorMode,
  detailPanelOpen,
  filterMatches,
  hasActiveSearch,
  houses,
  layoutMode,
  selectedBedZoneId,
  selectedHouseId,
  selectedOrchidGroup,
  selectedPhysicalBedId,
  selectedTarget,
  zoomData,
  zoomLevel,
  onReset,
  onSelectBedZone,
  onSelectHouse,
  onSelectOrchidGroup,
  onSelectPhysicalBed,
  onZoomIn,
  onZoomOut,
  onColorModeChange,
  onLayoutModeChange,
  variant = "desktop",
  search,
  notice,
  onControlsChange,
}: LeafletFarmMapProps) {
  const phone = variant === "phone";
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [mapZoom, setMapZoom] = useState(INITIAL_ZOOM);
  const [fontScale] = useState(readFontScale);
  const lastOrchidGroupIdRef = useRef<number | null>(null);
  const mapRenderer = useMemo(() => canvas({ padding: 0.5 }), []);
  const currentLevel = getLevelByMapZoom(mapZoom);

  const houseByNumber = useMemo(() => {
    const items = new Map<number, HouseStatusSummary>();
    houses.forEach((house) => items.set(house.houseNumber, house));
    return items;
  }, [houses]);
  const scaledHouseLayout = useMemo(
    () =>
      getScaledHouseLayout(
        houses,
        layoutMode,
        phone ? 0 : HOUSE_CARD_HEIGHT * fontScale,
      ),
    [fontScale, houses, layoutMode, phone],
  );

  const resetMap = useCallback(() => {
    map?.setView(
      toLatLng({ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 }),
      INITIAL_ZOOM,
      {
        animate: true,
      },
    );
    onReset();
  }, [map, onReset]);

  const controls = useMemo<FarmMapControls | null>(() => {
    if (!map) return null;
    const panelInset = () => map.getSize().y * PHONE_PANEL_SHARE;
    const geometryOfHouse = (houseId: number) => {
      const house = houses.find((item) => item.houseId === houseId);
      return scaledHouseLayout.find(
        (item) => item.houseNumber === house?.houseNumber,
      );
    };
    return {
      showFarm: () => fitFarm(map, scaledHouseLayout, true),
      focusHouse: (houseId) => {
        const geometry = geometryOfHouse(houseId);
        if (!geometry) return;
        const size = map.getSize();
        const top = PHONE_TOP_INSET;
        // Below the house: its name.
        const bottom = panelInset() + 36;
        const fitZoom = map.getBoundsZoom(
          boundsOf(geometry),
          false,
          point(32, top + bottom),
        );
        const zoom = Math.max(
          fitZoom,
          BED_VISIBLE_ZOOM,
          Math.log2(PHONE_HOUSE_MIN_WIDTH / geometry.width),
        );
        // A house taller than the space above the panel shows its end with the bed names.
        const screenHeight = geometry.height * 2 ** zoom;
        const free = Math.max(0, size.y - top - bottom - screenHeight);
        const houseEnd = map.project(
          toLatLng({ x: geometry.x + geometry.width / 2, y: geometry.y }),
          zoom,
        );
        const endOnScreen = size.y - bottom - free / 2;
        map.flyTo(
          map.unproject(houseEnd.subtract([0, endOnScreen - size.y / 2]), zoom),
          zoom,
          { duration: 0.45 },
        );
      },
      focusOrchidGroup: (orchidGroupId) => {
        const center = findOrchidGroupCenter(
          orchidGroupId,
          scaledHouseLayout,
          houseByNumber,
          zoomData,
        );
        if (!center) return;
        const zoom = Math.max(map.getZoom(), ORCHID_VISIBLE_ZOOM);
        // Put the block in the middle of the map area left above the panel.
        const shift = (panelInset() - PHONE_TOP_INSET) / 2;
        const target = map.unproject(
          map.project(toLatLng(center), zoom).add([0, shift]),
          zoom,
        );
        map.flyTo(target, zoom, { duration: 0.45 });
      },
    };
  }, [houseByNumber, houses, map, scaledHouseLayout, zoomData]);

  useEffect(() => {
    if (phone && controls) onControlsChange?.(controls);
  }, [controls, onControlsChange, phone]);

  // Phone: start with (and after a layout change, return to) the whole farm on screen.
  useEffect(() => {
    if (!phone || !map) return;
    fitFarm(map, scaledHouseLayout, false);
  }, [map, phone, scaledHouseLayout]);

  useEffect(() => {
    // Back from a group to the list: the map stays where the group was.
    const leftOrchidGroup =
      lastOrchidGroupIdRef.current != null && !selectedOrchidGroup;
    lastOrchidGroupIdRef.current = selectedOrchidGroup?.orchidGroupId ?? null;
    if (leftOrchidGroup) return;
    if (
      phone ||
      !map ||
      (!selectedOrchidGroup && (!selectedHouseId || !detailPanelOpen))
    ) {
      return;
    }

    const center = selectedOrchidGroup
      ? findOrchidGroupCenter(
          selectedOrchidGroup.orchidGroupId,
          scaledHouseLayout,
          houseByNumber,
          zoomData,
        )
      : (() => {
          const selectedHouse = houses.find(
            (house) => house.houseId === selectedHouseId,
          );
          const geometry = scaledHouseLayout.find(
            (item) => item.houseNumber === selectedHouse?.houseNumber,
          );
          return geometry
            ? {
                x: geometry.x + geometry.width / 2,
                y: geometry.y + geometry.height / 2,
              }
            : null;
        })();
    if (!center) {
      return;
    }

    const selectedCenter = toLatLng(center);
    const targetCenter = detailPanelOpen
      ? map.unproject(
          map.project(selectedCenter, map.getZoom()).add([SUMMARY_SHIFT, 0]),
          map.getZoom(),
        )
      : selectedCenter;
    map.panTo(targetCenter, { animate: true, duration: 0.35 });
  }, [
    detailPanelOpen,
    houseByNumber,
    houses,
    map,
    phone,
    scaledHouseLayout,
    selectedHouseId,
    selectedOrchidGroup,
    zoomData,
  ]);

  return (
    <div
      className="relative h-full min-h-0 overflow-hidden"
      style={{ backgroundColor: FARM_GROUND_COLORS.grass }}
    >
      <MapContainer
        attributionControl={false}
        center={toLatLng({ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 })}
        className="farm-leaflet-map h-full w-full"
        crs={CRS.Simple}
        doubleClickZoom={false}
        maxBounds={
          layoutMode === "ACTUAL" ? FARM_ACTUAL_PAN_BOUNDS : FARM_PAN_BOUNDS
        }
        maxBoundsViscosity={0.65}
        maxZoom={MAX_ZOOM}
        minZoom={MIN_ZOOM}
        renderer={mapRenderer}
        scrollWheelZoom
        wheelPxPerZoomLevel={WHEEL_PX_PER_ZOOM_LEVEL}
        zoom={INITIAL_ZOOM}
        zoomControl={false}
        zoomDelta={0.35}
        zoomSnap={0.05}
      >
        <MapInstanceBridge onReady={setMap} />
        <MapZoomBridge
          externalZoomLevel={zoomLevel}
          onMapZoomChange={setMapZoom}
          onZoomIn={onZoomIn}
          onZoomOut={onZoomOut}
        />
        <FarmBackgroundLayer />
        {scaledHouseLayout.map((geometry) => {
          const house = houseByNumber.get(geometry.houseNumber);
          if (!house) return null;

          return (
            <FarmHouseFeature
              key={house.houseId}
              geometry={geometry}
              filterMatches={filterMatches}
              fontScale={fontScale}
              hasActiveSearch={hasActiveSearch}
              house={house}
              houseGap={HOUSE_GAPS[layoutMode]}
              mapZoom={mapZoom}
              colorMode={colorMode}
              selectedBedZoneId={selectedBedZoneId}
              selectedHouseId={selectedHouseId}
              selectedOrchidGroup={selectedOrchidGroup}
              selectedPhysicalBedId={selectedPhysicalBedId}
              selectedTarget={selectedTarget}
              phone={phone}
              zoomData={zoomData}
              onSelectBedZone={onSelectBedZone}
              onSelectHouse={onSelectHouse}
              onSelectOrchidGroup={onSelectOrchidGroup}
              onSelectPhysicalBed={onSelectPhysicalBed}
            />
          );
        })}
      </MapContainer>

      {phone ? null : (
        <FarmMapOverlay
          currentLevel={currentLevel}
          colorMode={colorMode}
          houses={houses}
          layoutMode={layoutMode}
          map={map}
          notice={notice}
          resetMap={resetMap}
          onColorModeChange={onColorModeChange}
          onLayoutModeChange={(mode) => {
            onLayoutModeChange(mode);
            resetMap();
          }}
        >
          {search}
        </FarmMapOverlay>
      )}
    </div>
  );
}

function readFontScale() {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
}

/** Fits every house on a phone screen, letting the map zoom out that far. */
function fitFarm(
  map: LeafletMap,
  layout: FarmHouseGeometry[],
  animate: boolean,
) {
  if (layout.length === 0) return;
  // Room for the house labels drawn above each house.
  const margin = 24;
  const left = Math.min(...layout.map((item) => item.x)) - margin;
  const top = Math.min(...layout.map((item) => item.y)) - margin;
  const right = Math.max(...layout.map((item) => item.x + item.width)) + margin;
  const bottom =
    Math.max(...layout.map((item) => item.y + item.height)) + margin;
  const bounds = boundsOf({
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  });
  const padding = {
    paddingTopLeft: [12, PHONE_TOP_INSET] as [number, number],
    paddingBottomRight: [12, PHONE_FARM_BOTTOM_INSET] as [number, number],
  };
  // getBoundsZoom never goes below the current minimum, so lift it first.
  map.setMinZoom(-10);
  const fitZoom = map.getBoundsZoom(
    bounds,
    false,
    point(24, PHONE_TOP_INSET + PHONE_FARM_BOTTOM_INSET),
  );
  map.setMinZoom(Math.min(MIN_ZOOM, fitZoom - 0.5));
  map.fitBounds(bounds, { ...padding, animate });
}
