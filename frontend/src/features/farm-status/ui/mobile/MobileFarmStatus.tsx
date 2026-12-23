"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, Layers, Maximize, Search, X } from "lucide-react";
import type { OrchidGroup } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { SheetContent } from "@/shared/ui/primitives/sheet";
import type { FarmStatusTarget } from "../../lib/farmStatusUrl";
import { getColorLegendItems } from "../../lib/farmStatusView";
import type {
  FarmStatusColorMode,
  FarmStatusLayoutMode,
  FarmStatusView,
} from "../../model/types";
import type { FarmStatusScreen } from "../../model/useFarmStatusMap";
import { useFarmStatusTarget } from "../../model/useFarmStatusTarget";
import FarmMapCanvas, {
  type FarmMapControls,
} from "../components/FarmMapCanvas";
import { SelectionSummaryPanel } from "../components/StatusPanels";

const LAYOUT_OPTIONS: Array<[FarmStatusLayoutMode, string]> = [
  ["NORMALIZED", "정규화 배치"],
  ["ACTUAL", "실제 배치"],
];
const COLOR_OPTIONS: Array<[FarmStatusColorMode, string]> = [
  ["STATUS", "상태"],
  ["VARIETY", "품종"],
  ["AGE", "년생"],
];

const floatingButton =
  "flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-white px-3 text-sm font-semibold text-foreground shadow-[0_2px_10px_rgba(0,0,0,0.15)]";

/**
 * Phone version of 농장 현황: the whole farm fitted to the screen, a tap on a house zooms
 * into it, and the selection summary and search results open over the lower half.
 */
export function MobileFarmStatus({
  map,
  view,
}: {
  map: FarmStatusScreen;
  view: FarmStatusView;
}) {
  const [resultsOpen, setResultsOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [controls, setControls] = useState<FarmMapControls | null>(null);
  // The map starts with a default house selected; name one only after the person picked it.
  const [housePicked, setHousePicked] = useState(false);
  const selection = useFarmStatusTarget({ map, moves: controls });
  const zoomedIn = map.zoomLevel !== "FARM";
  const colorLabel =
    COLOR_OPTIONS.find(([mode]) => mode === view.colorMode)?.[1] ?? "";

  function selectOnMap(target: FarmStatusTarget) {
    setHousePicked(true);
    selection.open(target, { onMap: true });
  }

  function selectSearchResult(orchidGroup: OrchidGroup) {
    setHousePicked(true);
    selection.open({
      type: "BED_ZONE",
      id: orchidGroup.bedZoneId,
      orchidGroupId: orchidGroup.id,
    });
  }

  function showFarm() {
    setResultsOpen(false);
    setHousePicked(false);
    if (selection.target) {
      selection.close({ showFarm: true });
      return;
    }
    controls?.showFarm();
    map.resetToFarm();
  }

  function closeSearch() {
    map.clearSearch();
    setSearching(false);
    setResultsOpen(false);
  }

  return (
    <div className="relative h-full min-h-0 overflow-hidden">
      <FarmMapCanvas
        variant="phone"
        colorMode={view.colorMode}
        detailPanelOpen={false}
        filterMatches={map.filterMatches}
        hasActiveSearch={map.hasActiveSearch}
        houses={view.houses}
        layoutMode={view.layoutMode}
        selectedBedZoneId={map.selectedBedZoneId}
        selectedHouseId={map.selectedHouseId}
        selectedOrchidGroup={map.selectedOrchidGroup}
        selectedPhysicalBedId={map.selectedPhysicalBedId}
        selectedTarget={map.selectedTarget}
        zoomData={map.zoomData}
        zoomLevel={map.zoomLevel}
        onColorModeChange={view.onColorModeChange}
        onControlsChange={setControls}
        onLayoutModeChange={view.onLayoutModeChange}
        onReset={map.resetToFarm}
        onSelectBedZone={(zone) =>
          selectOnMap({ type: "BED_ZONE", id: zone.id, orchidGroupId: null })
        }
        onSelectHouse={(house) =>
          selectOnMap({ type: "HOUSE", id: house.houseId, orchidGroupId: null })
        }
        onSelectOrchidGroup={(group) =>
          selectOnMap({
            type: "BED_ZONE",
            id: group.bedZoneId,
            orchidGroupId: group.orchidGroupId,
          })
        }
        onSelectPhysicalBed={(bed) =>
          selectOnMap({ type: "PHYSICAL_BED", id: bed.id, orchidGroupId: null })
        }
        onZoomIn={() => void map.handleZoomIn()}
        onZoomOut={() => {
          map.handleZoomOut();
          // Back to the whole farm: the next pinch may land on another house.
          if (map.zoomLevel === "HOUSE") setHousePicked(false);
        }}
      />

      {searching ? (
        <SearchBar
          keyword={map.searchFilters.keyword}
          onChange={(keyword) => {
            map.updateSearchFilter("keyword", keyword);
            setResultsOpen(keyword.trim() !== "");
            selection.close();
          }}
          onClose={closeSearch}
        />
      ) : (
        <div className="absolute inset-x-3 top-3 z-[750] flex gap-2">
          {zoomedIn ? (
            <>
              <button
                type="button"
                className={floatingButton}
                onClick={showFarm}
              >
                <ChevronLeft size={20} aria-hidden="true" />
                전체 농장
              </button>
              <div className="flex min-w-0 flex-1 justify-center">
                {housePicked || selection.target ? (
                  <p
                    className={cn(floatingButton, "min-w-0 truncate text-base")}
                  >
                    {map.selectedHouse?.houseName}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="난 묶음 검색"
                className={cn(floatingButton, "w-11 px-0")}
                onClick={() => setSearching(true)}
              >
                <Search size={18} aria-hidden="true" />
              </button>
            </>
          ) : (
            <button
              type="button"
              className={cn(
                floatingButton,
                "min-w-0 flex-1 justify-start px-3.5 font-normal text-muted-foreground",
              )}
              onClick={() => setSearching(true)}
            >
              <Search size={18} aria-hidden="true" />난 묶음 검색
            </button>
          )}
          <button
            type="button"
            aria-label={`지도 보기 설정: ${colorLabel}`}
            className={floatingButton}
            onClick={() => setSettingsOpen(true)}
          >
            <Layers size={18} aria-hidden="true" />
            {zoomedIn ? null : colorLabel}
          </button>
        </div>
      )}

      {!searching && !zoomedIn && view.layoutMode === "NORMALIZED" ? (
        <p className="pointer-events-none absolute top-[4.25rem] left-3 z-[750] rounded-md bg-[#fff6de] px-2.5 py-1 text-xs font-semibold text-[#6e4a00]">
          정규화 배치 · 실제 크기 아님 · 숫자는 난 묶음 수
        </p>
      ) : null}

      {map.errorMessage ? (
        <p
          role="alert"
          className="absolute inset-x-3 top-16 z-[770] rounded-md border border-[#c25a3c] bg-destructive-soft p-3 text-sm text-[#8f2f19] shadow"
        >
          {map.errorMessage}
        </p>
      ) : null}

      {selection.target ? (
        <BottomPanel label="선택 요약">
          <div className="flex shrink-0 items-center gap-1 px-2">
            {searching && map.hasActiveSearch ? (
              <PanelBackButton
                label="검색 결과"
                onClick={() => {
                  setResultsOpen(true);
                  selection.close();
                }}
              />
            ) : selection.target.orchidGroupId != null ? (
              <PanelBackButton
                label="목록"
                onClick={selection.closeOrchidGroup}
              />
            ) : null}
            {map.loading ? (
              <span className="px-2 text-xs text-muted-foreground">
                불러오는 중
              </span>
            ) : null}
            <PanelCloseButton
              onClick={() => {
                setResultsOpen(false);
                selection.close();
              }}
            />
          </div>
          {selection.ready ? (
            <SelectionSummaryPanel
              className="rounded-none border-0 shadow-none"
              selection={map.selection}
              selectedHouse={map.selectedHouse}
              selectedOrchidGroup={map.selectedOrchidGroup}
              readOnly
              onSelectOrchidGroup={(group) =>
                selection.open({
                  ...selection.target!,
                  orchidGroupId: group.orchidGroupId,
                })
              }
            />
          ) : null}
        </BottomPanel>
      ) : resultsOpen && searching && map.hasActiveSearch ? (
        <SearchResultsPanel
          map={map}
          onClose={() => setResultsOpen(false)}
          onSelectResult={selectSearchResult}
        />
      ) : (
        <>
          <MapLegend view={view} />
          <button
            type="button"
            aria-label="전체 보기"
            className={cn(
              floatingButton,
              "absolute right-3 bottom-3 z-[750] w-11 px-0",
            )}
            onClick={showFarm}
          >
            <Maximize size={20} aria-hidden="true" />
          </button>
        </>
      )}

      <MapSettingsSheet
        open={settingsOpen}
        view={view}
        onOpenChange={setSettingsOpen}
      />
    </div>
  );
}

function SearchBar({
  keyword,
  onChange,
  onClose,
}: {
  keyword: string;
  onChange: (keyword: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute inset-x-0 top-0 z-[750] flex items-center gap-1 border-b border-border bg-white px-1.5 py-2 pr-3 shadow-sm">
      <button
        type="button"
        aria-label="검색 닫기"
        className="flex size-11 shrink-0 items-center justify-center"
        onClick={onClose}
      >
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
      <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border-2 border-primary pr-1.5 pl-3">
        <input
          // The search was opened on purpose: start typing straight away.
          autoFocus
          type="text"
          enterKeyHint="search"
          aria-label="전체 농장 난 묶음 검색"
          placeholder="품종, 그룹 이름"
          value={keyword}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        {keyword ? (
          <button
            type="button"
            aria-label="검색어 지우기"
            className="flex size-8 shrink-0 items-center justify-center rounded bg-muted text-foreground-subtle"
            onClick={() => onChange("")}
          >
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
      </label>
    </div>
  );
}

function SearchResultsPanel({
  map,
  onClose,
  onSelectResult,
}: {
  map: FarmStatusScreen;
  onClose: () => void;
  onSelectResult: (orchidGroup: OrchidGroup) => void;
}) {
  const results = map.searchResults;
  const houseCount = new Set(results.map((item) => item.houseId)).size;
  const selectedId = map.selectedOrchidGroup?.orchidGroupId ?? null;

  return (
    <BottomPanel label="검색 결과">
      <div className="flex shrink-0 items-center gap-2 pl-4">
        <h2 className="text-base font-bold">
          검색 결과 {map.searchLoading ? "" : `${results.length}개`}
          {!map.searchLoading && results.length > 0 ? (
            <span className="ml-1 text-xs font-medium text-muted-foreground">
              · {houseCount}개 동
            </span>
          ) : null}
        </h2>
        <PanelCloseButton onClick={onClose} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {map.searchGroupLoading ||
        map.searchGroups.length > 0 ||
        map.searchGroupError ? (
          <section aria-label="관련 그룹" className="px-4 pb-2">
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
              관련 그룹
            </p>
            {map.searchGroupLoading ? (
              <p className="text-sm text-muted-foreground">그룹 검색 중</p>
            ) : (
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                {map.searchGroups.map((group) => (
                  <button
                    key={group.key}
                    type="button"
                    aria-pressed={map.selectedSearchGroupKey === group.key}
                    disabled={map.searchGroupSelectionPending}
                    className={cn(
                      "max-w-56 shrink-0 rounded-md border px-3 py-2 text-left",
                      map.selectedSearchGroupKey === group.key
                        ? "border-[#246df2] bg-[#f4f8ff]"
                        : "border-border bg-white",
                    )}
                    onClick={() => void map.handleSelectSearchGroup(group)}
                  >
                    <span
                      className={cn(
                        "block text-[11px] font-bold",
                        group.type === "DERIVED"
                          ? "text-primary"
                          : "text-[#6b72c8]",
                      )}
                    >
                      {group.type === "DERIVED" ? "자동 그룹" : "사용자 그룹"}
                    </span>
                    <span className="block truncate text-sm font-semibold">
                      {group.label}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {group.description}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {map.searchGroupError ? (
              <p className="mt-1 text-xs text-[#9b341e]">
                {map.searchGroupError}
              </p>
            ) : null}
          </section>
        ) : null}
        {map.searchLoading ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">검색 중</p>
        ) : results.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            검색 결과가 없습니다.
          </p>
        ) : (
          <ul className="px-4">
            {results.map((orchidGroup) => (
              <li
                key={orchidGroup.id}
                className="border-t border-border-subtle"
              >
                <button
                  type="button"
                  aria-current={selectedId === orchidGroup.id || undefined}
                  className={cn(
                    "flex min-h-[3.25rem] w-full items-center gap-3 py-2 text-left",
                    selectedId === orchidGroup.id && "bg-info-soft",
                  )}
                  onClick={() => onSelectResult(orchidGroup)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {orchidGroup.varietyName}
                    </span>
                    <span className="block text-xs text-[#5e6a61]">
                      {orchidGroup.houseNumber}동{" "}
                      {orchidGroup.physicalBedNumber}다이{" "}
                      {orchidGroup.bedZoneName}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold">
                      {orchidGroup.quantity}분
                    </span>
                    <span className="block text-xs text-[#728076]">
                      {orchidGroup.status}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </BottomPanel>
  );
}

/** Not a modal: the map above stays usable while the panel is open. */
function BottomPanel({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="absolute inset-x-0 bottom-0 z-[760] flex h-1/2 flex-col rounded-t-lg bg-white pt-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.2)]"
    >
      {children}
    </section>
  );
}

function PanelBackButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="flex h-11 items-center gap-0.5 px-2 text-sm font-semibold text-foreground-subtle"
      onClick={onClick}
    >
      <ChevronLeft size={18} aria-hidden="true" />
      {label}
    </button>
  );
}

function PanelCloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="닫기"
      className="ml-auto flex size-11 shrink-0 items-center justify-center text-foreground-subtle"
      onClick={onClick}
    >
      <X size={20} aria-hidden="true" />
    </button>
  );
}

function MapLegend({ view }: { view: FarmStatusView }) {
  const items = getColorLegendItems(view.colorMode, view.houses);
  return (
    <ul
      aria-label="범례"
      className="pointer-events-none absolute bottom-3 left-3 z-[750] flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-x-2.5 gap-y-1 rounded-md bg-white/95 px-3 py-2 text-xs shadow-[0_2px_10px_rgba(0,0,0,0.15)]"
    >
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-full"
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function MapSettingsSheet({
  open,
  view,
  onOpenChange,
}: {
  open: boolean;
  view: FarmStatusView;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <div className="flex items-center">
          <DialogTitle className="text-lg font-bold">지도 보기</DialogTitle>
          <DialogClose
            aria-label="닫기"
            className="ml-auto flex size-11 items-center justify-center text-foreground-subtle"
          >
            <X size={20} aria-hidden="true" />
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">
          동 배치 방식과 난 묶음 색상 기준을 고릅니다.
        </DialogDescription>
        <OptionGroup
          label="배치"
          options={LAYOUT_OPTIONS}
          value={view.layoutMode}
          onChange={view.onLayoutModeChange}
        />
        <OptionGroup
          label="색상"
          options={COLOR_OPTIONS}
          value={view.colorMode}
          onChange={view.onColorModeChange}
        />
      </SheetContent>
    </Dialog>
  );
}

function OptionGroup<T extends string>({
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
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-sm font-semibold text-foreground-subtle">
        {label}
      </p>
      <div className="flex rounded-md border border-input bg-muted p-0.5">
        {options.map(([option, text]) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            className={cn(
              "h-11 flex-1 rounded-md text-sm",
              value === option
                ? "bg-white font-bold shadow-xs"
                : "text-foreground-subtle",
            )}
            onClick={() => onChange(option)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
