import { House, Minus, Plus } from "lucide-react";
import type { Map as LeafletMap } from "leaflet";
import type { ReactNode } from "react";
import type { FarmZoomLevel, HouseStatusSummary } from "@/entities/farm/types";
import { ORCHID_BLOCK_COLORS } from "@/entities/farm/orchidBlock";
import { cn } from "@/shared/lib/cn";
import type {
  FarmStatusColorMode,
  FarmStatusLayoutMode,
} from "../../../model/types";
import { getColorLegendItems, zoomLabel } from "../../../lib/farmStatusView";
import { MAX_ZOOM, MIN_ZOOM } from "./config";

/**
 * What floats over the map. The right side stays free for the selection summary (24.5rem), open or
 * not, so nothing moves when it opens.
 */
export function FarmMapOverlay({
  children,
  currentLevel,
  colorMode,
  houses,
  layoutMode,
  map,
  notice,
  resetMap,
  onColorModeChange,
  onLayoutModeChange,
}: {
  /** The search box, first in the row at the top. */
  children?: ReactNode;
  currentLevel: FarmZoomLevel;
  colorMode: FarmStatusColorMode;
  houses: HouseStatusSummary[];
  layoutMode: FarmStatusLayoutMode;
  map: LeafletMap | null;
  /** Below the row: what went wrong. */
  notice?: ReactNode;
  resetMap: () => void;
  onColorModeChange: (mode: FarmStatusColorMode) => void;
  onLayoutModeChange: (mode: FarmStatusLayoutMode) => void;
}) {
  const zoomIn = () => map?.setZoom(Math.min(MAX_ZOOM, map.getZoom() + 0.45));
  const zoomOut = () => map?.setZoom(Math.max(MIN_ZOOM, map.getZoom() - 0.45));
  const legendItems = getColorLegendItems(colorMode, houses);

  return (
    <>
      <div className="pointer-events-none absolute top-4 right-[26.25rem] left-4 z-[1000] flex flex-wrap items-start gap-2 *:pointer-events-auto">
        {children}
        <p className="flex h-8 items-center gap-1.5 rounded-sm border border-input bg-white px-2.5 text-sm whitespace-nowrap text-foreground">
          <span className="text-meta text-muted-foreground">단계</span>
          <span className="font-semibold">{zoomLabel(currentLevel)}</span>
        </p>
        <div className="pointer-events-none! flex flex-wrap gap-2 *:pointer-events-auto">
          <ToggleGroup
            label="보기"
            options={[
              ["NORMALIZED", "정규화 배치"],
              ["ACTUAL", "실제 배치"],
            ]}
            value={layoutMode}
            onChange={onLayoutModeChange}
          />
          <ToggleGroup
            label="색상"
            options={[
              ["STATUS", "상태"],
              ["VARIETY", "품종"],
              ["AGE", "년생"],
            ]}
            value={colorMode}
            onChange={onColorModeChange}
          />
          {layoutMode === "NORMALIZED" ? (
            <div className="pointer-events-none! basis-full">
              <p className="w-max rounded-sm border border-input bg-white px-2.5 py-0.75 text-meta text-foreground-subtle">
                비교용 배치 · 실제 크기 아님
              </p>
            </div>
          ) : null}
        </div>
        {notice ? <div className="basis-full">{notice}</div> : null}
      </div>

      <div className="pointer-events-none absolute bottom-4 left-4 z-[700] flex max-w-[calc(100%-27.5rem)] flex-col items-start gap-2 *:pointer-events-auto">
        <div className="flex w-8.5 flex-col divide-y divide-input overflow-hidden rounded-sm border border-input bg-white">
          <MapButton label="확대" onClick={zoomIn}>
            <Plus aria-hidden="true" className="size-4" />
          </MapButton>
          <MapButton label="축소" onClick={zoomOut}>
            <Minus aria-hidden="true" className="size-4" />
          </MapButton>
          <MapButton label="전체 보기" onClick={resetMap}>
            <House aria-hidden="true" className="size-4" />
          </MapButton>
        </div>
        <ul
          aria-label="범례"
          className="pointer-events-none! flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 rounded-sm border border-input bg-white px-3 py-1 text-meta text-foreground-subtle"
        >
          {legendItems.map((item) => (
            <LegendItem key={item.label} {...item} />
          ))}
          <LegendItem {...ORCHID_BLOCK_COLORS.SELECTED} label="선택" thick />
        </ul>
      </div>
    </>
  );
}

function MapButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="flex h-8 items-center justify-center text-foreground outline-none hover:bg-panel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function ToggleGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<[T, string]>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex h-8 divide-x divide-input overflow-hidden rounded-sm border border-input bg-white"
    >
      <span
        aria-hidden="true"
        className="flex items-center px-2.5 text-meta whitespace-nowrap text-muted-foreground"
      >
        {label}
      </span>
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          className={cn(
            "px-3 text-sm whitespace-nowrap text-foreground-subtle outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
            value === option ? "bg-accent font-semibold" : "hover:bg-panel",
          )}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function LegendItem({
  border,
  fill,
  label,
  thick = false,
}: {
  border: string;
  fill: string;
  label: string;
  thick?: boolean;
}) {
  return (
    <li className="flex items-center gap-1.5 whitespace-nowrap">
      <span
        aria-hidden="true"
        className="size-3.5 shrink-0"
        style={{
          background: fill,
          border: `${thick ? 2 : 1}px solid ${border}`,
        }}
      />
      {label}
    </li>
  );
}
