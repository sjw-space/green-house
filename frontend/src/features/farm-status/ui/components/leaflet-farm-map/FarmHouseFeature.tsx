import { Fragment } from "react";
import { Marker, Rectangle } from "react-leaflet";
import type {
  BedZone,
  FarmStatusZoomData,
  HouseStatusSummary,
  PhysicalBed,
} from "@/entities/farm/types";
import {
  countOrchidStatuses,
  ORCHID_BLOCK_COLORS,
} from "@/entities/farm/orchidBlock";
import {
  getOrchidVarietyColor,
  getTextColorForHex,
} from "@/entities/farm/orchidColors";
import type {
  FarmStatusColorMode,
  FarmStatusFilterMatches,
  SelectedFarmStatusOrchidGroup,
  SelectedTarget,
} from "../../../model/types";
import { AGE_COLORS } from "../../../lib/farmStatusView";
import {
  BED_VISIBLE_ZOOM,
  ORCHID_VISIBLE_ZOOM,
  ZONE_VISIBLE_ZOOM,
} from "./config";
import {
  boundsOf,
  getBedGeometries,
  getHouseDetailSource,
  getOrchidBlockGeometries,
  getZoneGeometries,
  toFarmStatusItem,
  toLatLng,
  type DetailSource,
  type FarmHouseGeometry,
  type VisualBedGeometry,
  type VisualZoneGeometry,
} from "./geometry";
import {
  createHouseCardIcon,
  createHouseNumberIcon,
  createNameIcon,
  createOrchidBlockIcon,
  stopLeafletClick,
  textFits,
} from "./icons";

const SELECTED = ORCHID_BLOCK_COLORS.SELECTED;
const MUTED = ORCHID_BLOCK_COLORS.MUTED;
/** Around what a search found: the pale blocks would not stand out from the grey ones. */
const FOUND_BORDER = "#14803e";
const LINE = "#d7ddd4";

export function FarmHouseFeature({
  geometry,
  filterMatches,
  fontScale,
  hasActiveSearch,
  house,
  houseGap,
  mapZoom,
  colorMode,
  selectedBedZoneId,
  selectedHouseId,
  selectedOrchidGroup,
  selectedPhysicalBedId,
  selectedTarget,
  zoomData,
  onSelectBedZone,
  onSelectHouse,
  onSelectOrchidGroup,
  onSelectPhysicalBed,
  phone = false,
}: {
  geometry: FarmHouseGeometry;
  filterMatches: FarmStatusFilterMatches;
  /** How much larger than normal the text is (the font size setting). */
  fontScale: number;
  hasActiveSearch: boolean;
  house: HouseStatusSummary;
  /** Free space beside the house, in the units of the map. */
  houseGap: number;
  mapZoom: number;
  colorMode: FarmStatusColorMode;
  selectedBedZoneId: number | null;
  selectedHouseId: number | null;
  selectedOrchidGroup: SelectedFarmStatusOrchidGroup | null;
  selectedPhysicalBedId: number | null;
  selectedTarget: SelectedTarget | null;
  zoomData: FarmStatusZoomData | null;
  onSelectBedZone: (zone: BedZone) => void;
  onSelectHouse: (house: HouseStatusSummary) => void;
  onSelectOrchidGroup: (group: SelectedFarmStatusOrchidGroup) => void;
  onSelectPhysicalBed: (bed: PhysicalBed) => void;
  /**
   * Phone: below bed zoom a tap anywhere in the house selects the house, not what is under it,
   * and one label carries the house number and its orchid group count.
   */
  phone?: boolean;
}) {
  const selected =
    selectedHouseId === house.houseId ||
    (selectedTarget?.type === "HOUSE" && selectedTarget.id === house.houseId);
  const matched = !hasActiveSearch || filterMatches.houseIds.has(house.houseId);
  const scale = 2 ** mapZoom;
  const housePx = geometry.width * scale;
  const showBedLabels = mapZoom >= BED_VISIBLE_ZOOM;
  const showZoneLabels = mapZoom >= ZONE_VISIBLE_ZOOM;
  const showOrchidLabels = mapZoom >= ORCHID_VISIBLE_ZOOM;
  const detailSource = getHouseDetailSource(house, zoomData);
  const bedGeometries = getBedGeometries(geometry, detailSource.physicalBeds);
  const selectHouseFirst = phone && !showBedLabels;
  const statuses = countOrchidStatuses(
    detailSource.physicalBeds.flatMap((bed) =>
      bed.bedZones.flatMap((zone) => zone.orchidGroups),
    ),
  );
  const selectHouse = () => onSelectHouse(house);
  // Orchid blocks are too small to aim at below bed zoom, so a tap there does nothing.
  const selectOrchidGroup = selectHouseFirst
    ? selectHouse
    : showBedLabels
      ? onSelectOrchidGroup
      : () => undefined;

  return (
    <>
      <Rectangle
        bounds={boundsOf(geometry)}
        eventHandlers={{
          click: (event) => {
            stopLeafletClick(event);
            onSelectHouse(house);
          },
        }}
        pathOptions={{
          color: selected ? SELECTED.border : matched ? LINE : MUTED.border,
          fillColor: selected
            ? SELECTED.fill
            : matched
              ? "#ffffff"
              : MUTED.fill,
          fillOpacity: 1,
          weight: selected ? 3 : 1,
        }}
      />

      <Marker
        icon={
          selectHouseFirst && housePx < 84 * fontScale
            ? createHouseNumberIcon({
                houseNumber: house.houseNumber,
                selected,
              })
            : createHouseCardIcon({
                abnormalCount: statuses.abnormal,
                groupCount: house.orchidGroupCount,
                houseNumber: house.houseNumber,
                maxWidth: Math.max(
                  housePx + houseGap * scale - 4,
                  phone ? 120 * fontScale : 0,
                ),
                minWidth: Math.min(housePx, 200),
                oneLine: phone,
                selected,
                warningCount: statuses.warning,
              })
        }
        interactive={false}
        keyboard={false}
        position={toLatLng({
          x: geometry.x + geometry.width / 2,
          y: geometry.y,
        })}
      />

      {bedGeometries.map(({ bed, rect }) => (
        <FarmBedFeature
          key={`${house.houseId}-${bed.number}`}
          bed={bed}
          detailSource={detailSource}
          filterMatches={filterMatches}
          fontScale={fontScale}
          hasActiveSearch={hasActiveSearch}
          colorMode={colorMode}
          mapZoom={mapZoom}
          rect={rect}
          selectedBedZoneId={selectedBedZoneId}
          selectedOrchidGroup={selectedOrchidGroup}
          selectedPhysicalBedId={selectedPhysicalBedId}
          showBedLabel={showBedLabels}
          showGroupCount={showBedLabels && !showZoneLabels}
          showOrchidLabels={showOrchidLabels}
          showZoneLabels={showZoneLabels}
          onSelectBed={(selectedBed) => {
            if (detailSource.isReal && !selectHouseFirst) {
              onSelectPhysicalBed(selectedBed);
              return;
            }

            onSelectHouse(house);
          }}
          onSelectBedZone={selectHouseFirst ? selectHouse : onSelectBedZone}
          onSelectOrchidGroup={selectOrchidGroup}
        />
      ))}
    </>
  );
}

function FarmBedFeature({
  bed,
  detailSource,
  filterMatches,
  fontScale,
  hasActiveSearch,
  colorMode,
  mapZoom,
  rect,
  selectedBedZoneId,
  selectedOrchidGroup,
  selectedPhysicalBedId,
  showBedLabel,
  showGroupCount,
  showOrchidLabels,
  showZoneLabels,
  onSelectBed,
  onSelectBedZone,
  onSelectOrchidGroup,
}: {
  bed: PhysicalBed;
  detailSource: DetailSource;
  filterMatches: FarmStatusFilterMatches;
  fontScale: number;
  hasActiveSearch: boolean;
  colorMode: FarmStatusColorMode;
  mapZoom: number;
  rect: VisualBedGeometry;
  selectedBedZoneId: number | null;
  selectedOrchidGroup: SelectedFarmStatusOrchidGroup | null;
  selectedPhysicalBedId: number | null;
  showBedLabel: boolean;
  showGroupCount: boolean;
  showOrchidLabels: boolean;
  showZoneLabels: boolean;
  onSelectBed: (bed: PhysicalBed) => void;
  onSelectBedZone: (zone: BedZone) => void;
  onSelectOrchidGroup: (group: SelectedFarmStatusOrchidGroup) => void;
}) {
  const selected = selectedPhysicalBedId === bed.id;
  const bedPx = rect.width * 2 ** mapZoom;
  const nameText = `${bed.number}다이`;
  const zoneGeometries = getZoneGeometries(rect, bed.bedZones);
  const groupCount = bed.bedZones.reduce(
    (sum, zone) => sum + zone.orchidGroups.length,
    0,
  );
  const groupCountText = `${groupCount}묶음`;

  return (
    <>
      <Rectangle
        bounds={boundsOf(rect)}
        eventHandlers={{
          click: (event) => {
            stopLeafletClick(event);
            onSelectBed(bed);
          },
        }}
        pathOptions={{
          color: SELECTED.border,
          fillColor: SELECTED.fill,
          // Not selected it only takes clicks: what is below shows through.
          fillOpacity: selected ? 1 : 0,
          opacity: selected ? 1 : 0,
          weight: 3,
        }}
      />
      {showBedLabel && textFits(nameText, bedPx, fontScale) ? (
        <Marker
          icon={createNameIcon({
            line: showZoneLabels ? 1 : 0,
            selected,
            side: "below",
            text: nameText,
          })}
          interactive={false}
          keyboard={false}
          position={toLatLng({ x: rect.x + rect.width / 2, y: rect.y })}
        />
      ) : null}
      {showGroupCount && textFits(groupCountText, bedPx, fontScale) ? (
        <Marker
          icon={createNameIcon({
            selected: false,
            side: "above",
            text: groupCountText,
          })}
          interactive={false}
          keyboard={false}
          position={toLatLng({
            x: rect.x + rect.width / 2,
            y: rect.y + rect.height,
          })}
        />
      ) : null}

      {zoneGeometries.map(({ zone, zoneRect }) => (
        <FarmZoneFeature
          key={`${bed.id}-${zone.side}-${zone.id}`}
          detailSource={detailSource}
          filterMatches={filterMatches}
          fontScale={fontScale}
          hasActiveSearch={hasActiveSearch}
          colorMode={colorMode}
          mapZoom={mapZoom}
          selectedOrchidGroupId={selectedOrchidGroup?.orchidGroupId ?? null}
          selected={selectedBedZoneId === zone.id}
          showOrchidLabels={showOrchidLabels}
          showZoneLabel={showZoneLabels}
          bed={bed}
          zone={zone}
          zoneRect={zoneRect}
          onSelectBedZone={onSelectBedZone}
          onSelectOrchidGroup={onSelectOrchidGroup}
        />
      ))}
    </>
  );
}

function FarmZoneFeature({
  bed,
  detailSource,
  filterMatches,
  fontScale,
  hasActiveSearch,
  colorMode,
  mapZoom,
  selectedOrchidGroupId,
  selected,
  showOrchidLabels,
  showZoneLabel,
  zone,
  zoneRect,
  onSelectBedZone,
  onSelectOrchidGroup,
}: {
  bed: PhysicalBed;
  detailSource: DetailSource;
  filterMatches: FarmStatusFilterMatches;
  fontScale: number;
  hasActiveSearch: boolean;
  colorMode: FarmStatusColorMode;
  mapZoom: number;
  selectedOrchidGroupId: number | null;
  selected: boolean;
  showOrchidLabels: boolean;
  showZoneLabel: boolean;
  zone: BedZone;
  zoneRect: VisualZoneGeometry;
  onSelectBedZone: (zone: BedZone) => void;
  onSelectOrchidGroup: (group: SelectedFarmStatusOrchidGroup) => void;
}) {
  const hasGroups = zone.orchidGroups.length > 0;
  const matched = !hasActiveSearch || filterMatches.bedZoneIds.has(zone.id);
  const sideLabel =
    zone.side === "LEFT" ? "좌" : zone.side === "RIGHT" ? "우" : zone.name;
  const nameText = `${sideLabel} ${zone.orchidGroups.length}`;
  const scale = 2 ** mapZoom;
  const orchidBlockGeometries = getOrchidBlockGeometries(zoneRect, zone, bed);

  return (
    <>
      <Rectangle
        bounds={boundsOf(zoneRect)}
        eventHandlers={{
          click: (event) => {
            stopLeafletClick(event);
            if (detailSource.isReal) {
              onSelectBedZone(zone);
            }
          },
        }}
        pathOptions={{
          color: selected ? SELECTED.border : LINE,
          fillColor: selected
            ? SELECTED.fill
            : matched
              ? "#ffffff"
              : MUTED.fill,
          fillOpacity: 1,
          weight: selected ? 3 : 1,
        }}
      />
      {showZoneLabel &&
      textFits(nameText, zoneRect.width * scale + 4, fontScale) ? (
        <Marker
          icon={createNameIcon({ selected, side: "below", text: nameText })}
          interactive={false}
          keyboard={false}
          position={toLatLng({
            x: zoneRect.x + zoneRect.width / 2,
            y: zoneRect.y,
          })}
        />
      ) : null}
      {hasGroups
        ? orchidBlockGeometries.map(({ group, rect }) => {
            const selectedGroup = selectedOrchidGroupId === group.id;
            const matchedGroup =
              !hasActiveSearch || filterMatches.orchidGroupIds.has(group.id);
            const colors = selectedGroup
              ? SELECTED
              : matchedGroup
                ? getBlockColors(group, colorMode)
                : MUTED;
            const found = hasActiveSearch && matchedGroup && !selectedGroup;
            const icon = showOrchidLabels
              ? createOrchidBlockIcon({
                  color: matchedGroup
                    ? getTextColorForHex(colors.fill) === "#FFFFFF"
                      ? "#ffffff"
                      : "#17251b"
                    : "#5f6b63",
                  fontScale,
                  group,
                  height: rect.height * scale,
                  plain: colorMode !== "STATUS" && !selectedGroup,
                  width: rect.width * scale,
                })
              : null;

            return (
              <Fragment key={group.id}>
                <Rectangle
                  bounds={boundsOf(rect)}
                  eventHandlers={{
                    click: (event) => {
                      stopLeafletClick(event);
                      onSelectOrchidGroup(toFarmStatusItem(group, zone));
                    },
                  }}
                  pathOptions={{
                    color: found ? FOUND_BORDER : colors.border,
                    fillColor: colors.fill,
                    fillOpacity: 1,
                    weight: selectedGroup || found ? 2 : 1,
                  }}
                />
                {icon ? (
                  <Marker
                    icon={icon}
                    interactive={false}
                    keyboard={false}
                    position={toLatLng({
                      x: rect.x + rect.width / 2,
                      y: rect.y + rect.height / 2,
                    })}
                  />
                ) : null}
              </Fragment>
            );
          })
        : null}
    </>
  );
}

function getBlockColors(
  group: BedZone["orchidGroups"][number],
  colorMode: FarmStatusColorMode,
): { fill: string; border: string } {
  if (colorMode === "VARIETY") return getOrchidVarietyColor(group);
  if (colorMode === "AGE") {
    const age = group.ageYear ?? 0;
    return AGE_COLORS[age >= 5 ? 3 : age >= 3 ? 2 : age >= 1 ? 1 : 0];
  }
  return ORCHID_BLOCK_COLORS[group.statusCategory];
}
