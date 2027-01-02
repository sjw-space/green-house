"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { House, OrchidGroup } from "@/entities/farm/types";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { useFarmBedViewportCache } from "@/entities/farm/model/useFarmBedViewportCache";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  DialogTitleBar,
  phoneScreenBarClassName,
} from "@/shared/ui/DialogFrame";
import {
  Dialog,
  DialogActions,
  DialogContent,
} from "@/shared/ui/primitives/dialog";
import { Button } from "@/shared/ui/primitives/button";
import { BedStepper, HouseStepper } from "./FarmBedNavigation";
import {
  buildTargetTree,
  countSelectedGroups,
  filterTargetTree,
  selectionState,
} from "./farmSelectionTree";
import {
  FarmSelectionBedCarousel,
  SelectionCheckbox,
} from "./FarmSelectionBedCarousel";
import { useFarmBedCarousel } from "./useFarmBedCarousel";

export type FarmSelectionContext = {
  keyword: string;
  setKeyword: (value: string) => void;
  selectedIds: Set<number>;
  selectableIds: Set<number>;
  toggleIds: (ids: number[]) => void;
};

export function FarmGroupSelectionDialog({
  groups,
  houses,
  initialSelectedIds,
  initialKeyword = "",
  onClose,
  onConfirm,
  title,
  phoneBack,
  description,
  searchPlaceholder = "위치, 품종 또는 그룹 이름 검색",
  renderQuickSelection,
  onManualSelection,
  loading = false,
  error,
  onRetry,
}: {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  groups: OrchidGroup[];
  houses: House[];
  initialSelectedIds: Set<number>;
  initialKeyword?: string;
  onClose: () => void;
  onConfirm: (selectedIds: Set<number>) => void;
  title: string;
  /** The screen it was opened from, for `‹` on phones. Inside another window: that window. */
  phoneBack?: string;
  description: string;
  searchPlaceholder?: string;
  renderQuickSelection?: (context: FarmSelectionContext) => ReactNode;
  onManualSelection?: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(initialSelectedIds),
  );
  const [keyword, setKeyword] = useState(initialKeyword);
  const [houseNavigation, setHouseNavigation] = useState<{
    houseId: number;
  } | null>(null);
  const [returnFocus] = useState(() =>
    typeof document === "undefined"
      ? null
      : (document.activeElement as HTMLElement | null),
  );
  const selectedGroups = groups.filter((group) => selectedIds.has(group.id));
  const tree = useMemo(() => buildTargetTree(groups, houses), [groups, houses]);
  const visibleTree = useMemo(
    () => filterTargetTree(tree, keyword),
    [keyword, tree],
  );
  const { bedOrder, bedsById, loadAround } = useFarmBedViewportCache(
    houses[0]?.physicalBeds[0]?.id ?? null,
  );
  const carousel = useFarmBedCarousel(bedOrder, loadAround);
  const visibleGroupIds = useMemo(
    () =>
      new Set(
        visibleTree.flatMap((house) => house.groups.map((group) => group.id)),
      ),
    [visibleTree],
  );
  const selectedQuantity = selectedGroups.reduce(
    (sum, group) => sum + group.quantity,
    0,
  );
  const selectedZoneCount = new Set(
    selectedGroups.map((group) => group.bedZoneId),
  ).size;
  const selectableIds = useMemo(
    () => new Set(groups.map((group) => group.id)),
    [groups],
  );
  const normalizedKeyword = keyword.trim().toLocaleLowerCase("ko");
  const firstSearchHouseId = normalizedKeyword ? visibleTree[0]?.id : null;
  const mobile = useMobileLayout() === true;
  // Phones show one bed at a time: while searching, only the beds with results are stops.
  const searchStops = useMemo(() => {
    if (!mobile || !normalizedKeyword) return null;
    const bedIds = new Set(
      visibleTree.flatMap((house) =>
        house.beds.filter((bed) => bed.groups.length > 0).map((bed) => bed.id),
      ),
    );
    return bedOrder.flatMap((bed, index) =>
      bedIds.has(bed.id) ? [index] : [],
    );
  }, [bedOrder, mobile, normalizedKeyword, visibleTree]);
  const targetHouseNavigation = useMemo(
    () =>
      houseNavigation ??
      (firstSearchHouseId != null ? { houseId: firstSearchHouseId } : null),
    [firstSearchHouseId, houseNavigation, normalizedKeyword],
  );

  function updateKeyword(value: string) {
    setHouseNavigation(null);
    setKeyword(value);
  }

  function toggleIds(targetIds: number[]) {
    const availableIds = targetIds.filter((id) => selectableIds.has(id));
    const shouldSelect = availableIds.some((id) => !selectedIds.has(id));
    setSelectedIds((current) => {
      const next = new Set(current);
      availableIds.forEach((id) => {
        if (shouldSelect) next.add(id);
        else next.delete(id);
      });
      return next;
    });
  }

  function toggleGroups(targetGroups: OrchidGroup[]) {
    onManualSelection?.();
    toggleIds(targetGroups.map((group) => group.id));
  }

  const loaded = !error && !loading;
  const ready = loaded && visibleTree.length > 0;
  // Without results the buttons stay where they are, so that the search does not move.
  const bedStepper = loaded ? (
    <BedStepper bedOrder={bedOrder} carousel={carousel} disabled={!ready} />
  ) : null;
  const activeHouseId = bedOrder[carousel.activeIndex]?.houseId;
  const housesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = housesRef.current;
    const house = list?.querySelector(`[data-house-id="${activeHouseId}"]`);
    if (!list || !house) return;
    const view = list.getBoundingClientRect();
    const item = house.getBoundingClientRect();
    if (item.left < view.left) list.scrollLeft += item.left - view.left;
    else if (item.right > view.right)
      list.scrollLeft += item.right - view.right;
  }, [activeHouseId, ready]);
  const housePicker = ready ? (
    // The frame is around what is in sight, not around all the houses: its ends stay closed.
    <div className="relative max-w-full min-w-0">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-1 h-8 rounded-sm border border-input max-lg:h-11"
      />
      <div
        ref={housesRef}
        role="group"
        aria-label="동 선택"
        className="table-scroll flex overflow-x-auto rounded-sm"
      >
        {visibleTree.map((house) => {
          const current = house.id === activeHouseId;
          return (
            <div
              className={cn(
                "flex h-8 shrink-0 items-center border-input pl-2.5 not-first:border-l max-lg:h-11",
                current && "bg-accent",
              )}
              data-house-id={house.id}
              key={house.id}
            >
              <SelectionCheckbox
                label={`${house.number}동 전체`}
                {...selectionState(house.groups, selectedIds)}
                disabled={house.groups.length === 0}
                onChange={() => {
                  toggleGroups(house.groups);
                  setHouseNavigation({ houseId: house.id });
                }}
              />
              <button
                type="button"
                aria-label={`${house.number}동 배치 보기`}
                aria-current={current ? "true" : undefined}
                className="h-full cursor-pointer pr-3 pl-2 text-sm whitespace-nowrap text-foreground tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                onClick={() => setHouseNavigation({ houseId: house.id })}
              >
                <span className={current ? "font-semibold" : undefined}>
                  {house.number}동
                </span>{" "}
                <span className="text-meta text-muted-foreground">
                  {countSelectedGroups(house.groups, selectedIds)}/
                  {house.groups.length}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  ) : null;

  return (
    <div onMouseDown={(event) => event.stopPropagation()}>
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent
          onEscapeKeyDown={(event) => event.stopPropagation()}
          className="flex h-[min(calc(100dvh-1rem),51rem)] w-[calc(100%-2rem)] max-w-7xl flex-col overflow-hidden rounded-sm border border-input bg-white max-lg:[&_input]:text-base max-lg:[&_select]:text-base"
          phoneScreen={{
            title,
            back: phoneBack,
            className: phoneScreenBarClassName,
          }}
          onMouseDown={(event) => event.stopPropagation()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (returnFocus?.isConnected) returnFocus.focus();
          }}
        >
          <DialogTitleBar title={title} context={description} />

          <div className="shrink-0 space-y-2 border-b border-border px-4 py-2 max-lg:px-3">
            {/* As high as the houses with their scroll bar, whatever the search finds. */}
            <div className="flex items-start gap-3 lg:min-h-10.5">
              <label className="flex h-8 w-64 shrink-0 items-center gap-2 rounded-sm border border-input bg-white px-2.5 text-foreground-subtle focus-within:border-primary focus-within:ring-1 focus-within:ring-primary max-lg:h-11 max-lg:w-full">
                <Search className="size-4 shrink-0" aria-hidden="true" />
                <input
                  autoFocus
                  className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  placeholder={searchPlaceholder}
                  aria-label="난 묶음 검색"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                  value={keyword}
                  onChange={(event) => updateKeyword(event.target.value)}
                />
              </label>
              {mobile ? null : (
                <div className="flex min-w-0 flex-1 justify-end">
                  {housePicker}
                </div>
              )}
              {loaded ? (
                <HouseStepper
                  bedOrder={bedOrder}
                  carousel={carousel}
                  disabled={!ready}
                />
              ) : null}
              {renderQuickSelection ? null : bedStepper}
            </div>

            {renderQuickSelection ? (
              <div className="flex items-start gap-3 lg:min-h-8">
                <div className="min-w-0 flex-1 space-y-2">
                  {renderQuickSelection({
                    keyword,
                    setKeyword: updateKeyword,
                    selectedIds,
                    selectableIds,
                    toggleIds,
                  })}
                </div>
                {bedStepper}
              </div>
            ) : null}
          </div>

          <div className="table-scroll min-h-0 flex-1 overflow-y-auto px-4 py-1.5 max-lg:overscroll-contain max-lg:px-3">
            {error ? (
              <p role="alert" className="py-12 text-center text-sm">
                {error}{" "}
                {onRetry ? (
                  <button type="button" className="underline" onClick={onRetry}>
                    다시 조회
                  </button>
                ) : null}
              </p>
            ) : loading ? (
              <p
                role="status"
                className="py-12 text-center text-sm text-muted-foreground"
              >
                난 묶음 확인 중
              </p>
            ) : ready ? (
              <>
                {mobile ? <div className="py-2">{housePicker}</div> : null}
                <FarmSelectionBedCarousel
                  carousel={carousel}
                  bedOrder={bedOrder}
                  bedsById={bedsById}
                  selectedIds={selectedIds}
                  visibleGroupIds={visibleGroupIds}
                  groupsById={new Map(groups.map((group) => [group.id, group]))}
                  houseNavigation={targetHouseNavigation}
                  searchStops={searchStops}
                  onViewportIndexChange={loadAround}
                  onToggleGroups={toggleGroups}
                />
              </>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                검색 결과가 없습니다.
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3 border-t border-border px-4 py-2 max-lg:flex-col max-lg:items-stretch max-lg:gap-0 max-lg:p-0">
            <p className="text-sm text-foreground tabular-nums max-lg:px-3 max-lg:pt-2">
              <span className="font-semibold">
                {selectedGroups.length.toLocaleString("ko-KR")}묶음{" "}
                {selectedQuantity.toLocaleString("ko-KR")}분
              </span>{" "}
              <span className="ml-1.5 text-meta text-muted-foreground">
                {selectedZoneCount}개 구역에서 선택
              </span>
            </p>
            <DialogActions className="flex flex-1 items-center gap-1.5 max-lg:border-t-0! max-lg:px-3! max-lg:pt-2! lg:[&>button:first-child]:mr-auto lg:[&>button:last-child]:ml-1.5">
              <Button
                variant="outline"
                disabled={selectedIds.size === 0}
                type="button"
                onClick={() => {
                  onManualSelection?.();
                  setSelectedIds(new Set());
                }}
              >
                선택 초기화
              </Button>
              <Button
                variant="outline"
                className="max-lg:hidden"
                type="button"
                onClick={onClose}
              >
                취소
              </Button>
              <Button
                disabled={loading || !!error || selectedGroups.length === 0}
                type="button"
                onClick={() =>
                  onConfirm(new Set(selectedGroups.map((group) => group.id)))
                }
              >
                대상 확정
              </Button>
            </DialogActions>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
