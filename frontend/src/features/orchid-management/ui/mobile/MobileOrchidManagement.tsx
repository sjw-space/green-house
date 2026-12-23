"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Layers, Search, X } from "lucide-react";
import Link from "next/link";
import type { OrchidGroup } from "@/entities/farm/types";
import { farmQueryKeys } from "@/entities/farm/model/farmQueryKeys";
import { cn } from "@/shared/lib/cn";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { Button } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { SheetContent } from "@/shared/ui/primitives/sheet";
import { fetchHouse } from "../../api/orchidManagementApi";
import { formatCellRange } from "../../lib/orchidManagementUtils";
import ContinuousBedMap from "../components/ContinuousBedMap";
import {
  OrchidStatusBadge,
  formatOrchidMeta,
} from "../components/OrchidGroupList";
import type { OrchidManagementScreen } from "../useOrchidManagementScreen";

const VIEW_PARAM = "view";
const LIST_VIEW = "list";

const pagerButton =
  "flex size-11 shrink-0 items-center justify-center rounded-md border border-input bg-white disabled:opacity-40";

/**
 * Phone version of 난 묶음 관리: one bed at a time or a house-wide list, a detail sheet,
 * and, on tablets held upright (`md` and up), work records for one or several orchid groups.
 * Placement edits need the PC screen (1024px, a tablet on its side); work registration also works
 * on an upright tablet.
 */
export function MobileOrchidManagement({
  screen,
}: {
  screen: OrchidManagementScreen;
}) {
  const writeParams = useUrlSearchParamsWriter();
  const listView = useSearchParams().get(VIEW_PARAM) === LIST_VIEW;
  const [sheetGroupId, setSheetGroupId] = useState<number | null>(null);
  const { bedViewport, orchidManagement, multiSelection } = screen;
  const currentBed = bedViewport.bedOrder[bedViewport.startBedIndex];
  const houseId = currentBed?.houseId ?? null;
  const houses = bedViewport.bedOrder.filter(
    (bed, index, beds) => beds[index - 1]?.houseId !== bed.houseId,
  );
  // Shares the viewport key prefix so saving work refreshes it with the map.
  const house = useQuery({
    queryKey: [...farmQueryKeys.status.viewports, "house", houseId],
    queryFn: () => fetchHouse(houseId!),
    enabled: houseId != null,
    staleTime: 30_000,
  });
  const houseGroups = (house.data?.physicalBeds ?? []).flatMap((bed) =>
    bed.bedZones.flatMap((zone) => zone.orchidGroups),
  );
  const selected = orchidManagement.selectedOrchidGroup;
  const sheetGroup =
    sheetGroupId != null && selected?.id === sheetGroupId ? selected : null;

  function setListView(next: boolean) {
    writeParams((params) => {
      if (next) params.set(VIEW_PARAM, LIST_VIEW);
      else params.delete(VIEW_PARAM);
    });
  }

  function openGroup(orchidGroup: OrchidGroup) {
    if (multiSelection.enabled) {
      multiSelection.toggleOrchidGroup(orchidGroup.id, orchidGroup);
      return;
    }
    screen.selectSearchResult(orchidGroup);
    setSheetGroupId(orchidGroup.id);
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="이전 동"
            className={pagerButton}
            disabled={!bedViewport.hasPreviousHouse}
            onClick={bedViewport.actions.previousHouse}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <select
            aria-label="동"
            value={houseId ?? ""}
            onChange={(event) => screen.goToHouse(Number(event.target.value))}
            className="h-11 rounded-md border border-input bg-white px-2 text-base font-bold"
          >
            {houses.map((bed) => (
              <option key={bed.houseId} value={bed.houseId}>
                {bed.houseNumber}동
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="다음 동"
            className={pagerButton}
            disabled={!bedViewport.hasNextHouse}
            onClick={bedViewport.actions.nextHouse}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
        <div
          role="group"
          aria-label="보기"
          className="ml-auto flex shrink-0 rounded-md border border-input bg-muted p-0.5"
        >
          {[
            { label: "배치도", list: false },
            {
              label: `목록${house.data ? ` ${houseGroups.length}` : ""}`,
              list: true,
            },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={listView === option.list}
              onClick={() => setListView(option.list)}
              className={cn(
                "h-[38px] rounded-md px-3 text-sm whitespace-nowrap",
                listView === option.list
                  ? "bg-white font-bold shadow-xs"
                  : "text-foreground-subtle",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {listView ? (
        <HouseGroupList
          groups={houseGroups}
          loading={house.isPending && houseId != null}
          error={house.error?.message}
          screen={screen}
          onOpen={openGroup}
        />
      ) : (
        <BedMap
          screen={screen}
          onOpen={(id) => {
            screen.handleSelectOrchidGroup(id);
            if (!multiSelection.enabled) setSheetGroupId(id);
          }}
        />
      )}
      {multiSelection.enabled ? (
        <MultiSelectionBar screen={screen} />
      ) : listView ? null : (
        <HouseSummary groups={houseGroups} loading={house.isPending} />
      )}
      <OrchidGroupSheet
        screen={screen}
        orchidGroup={sheetGroup}
        onClose={() => setSheetGroupId(null)}
      />
    </div>
  );
}

function BedMap({
  screen,
  onOpen,
}: {
  screen: OrchidManagementScreen;
  onOpen: (orchidGroupId: number) => void;
}) {
  const { bedViewport, orchidManagement, multiSelection } = screen;
  const [viewOpen, setViewOpen] = useState(false);
  const index = bedViewport.startBedIndex;
  const bed = bedViewport.bedOrder[index];
  const houseBeds = bedViewport.bedOrder.filter(
    (item) => item.houseId === bed?.houseId,
  );
  const position = houseBeds.findIndex((item) => item.id === bed?.id);

  return (
    <section
      aria-label="배치도"
      className="flex min-h-0 flex-1 flex-col rounded-md border border-border bg-white px-1.5 pt-1 pb-1.5"
    >
      <div className="flex h-11 shrink-0 items-center">
        <button
          type="button"
          aria-label="이전 다이"
          className="flex size-11 items-center justify-center disabled:opacity-30"
          disabled={index <= 0}
          onClick={() => bedViewport.actions.setStartIndex(index - 1)}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <h2 className="min-w-0 flex-1 text-center text-base font-bold whitespace-nowrap">
          {bed ? `${bed.houseNumber}동 ${bed.number}다이` : ""}{" "}
          <span className="text-xs font-medium text-muted-foreground">
            {position + 1} / {houseBeds.length}
          </span>
        </h2>
        <button
          type="button"
          aria-label="배치도 보기 설정"
          className="flex size-11 items-center justify-center text-foreground-subtle"
          onClick={() => setViewOpen(true)}
        >
          <Layers size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="다음 다이"
          className="flex size-11 items-center justify-center disabled:opacity-30"
          disabled={index >= bedViewport.bedOrder.length - 1}
          onClick={() => bedViewport.actions.setStartIndex(index + 1)}
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <ContinuousBedMap
          bedOrder={bedViewport.bedOrder}
          bedsById={bedViewport.bedsById}
          startBedIndex={index}
          visibleBedCount={bedViewport.visibleBedCount}
          slideCount={1}
          distinguishVarietyColors={screen.distinguishVarietyColors}
          actualPlacement={screen.actualPlacement}
          filteredOrchidGroupIds={
            screen.searchGroupOrchidGroupIds ??
            orchidManagement.filteredOrchidGroupIds
          }
          multiSelectEnabled={multiSelection.enabled}
          selectedOrchidGroupIds={multiSelection.selectedIds}
          selection={orchidManagement.selection}
          showScale={screen.showScale}
          cellRangePick={screen.mapCellRangePick}
          onStartBedIndexChange={bedViewport.actions.setStartIndex}
          onPickCellRange={screen.pickMapCellRange}
          onSelectBedZone={(bedZoneId) => {
            screen.clearMapCellRangePick();
            orchidManagement.actions.selectBedZone(bedZoneId);
          }}
          onSelectPhysicalBed={(physicalBedId) => {
            screen.clearMapCellRangePick();
            orchidManagement.actions.selectPhysicalBed(physicalBedId);
          }}
          onSelectOrchidGroup={onOpen}
        />
      </div>
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <SheetContent>
          <div className="flex items-center">
            <DialogTitle className="text-lg font-bold">배치도 보기</DialogTitle>
            <DialogClose
              aria-label="닫기"
              className="ml-auto flex size-11 items-center justify-center text-foreground-subtle"
            >
              <X size={20} aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="sr-only">
            배치도의 색상과 눈금을 고릅니다.
          </DialogDescription>
          <ViewOption
            label="색상 구별"
            description="품종마다 다른 색으로 표시"
            checked={screen.distinguishVarietyColors}
            onChange={screen.toggleVarietyColors}
          />
          <ViewOption
            label="눈금"
            description="왼쪽에 칸 번호 표시"
            checked={screen.showScale}
            onChange={() => screen.setShowScale(!screen.showScale)}
          />
        </SheetContent>
      </Dialog>
    </section>
  );
}

function ViewOption({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex min-h-12 items-center justify-between gap-3">
      <span>
        <span className="block text-base font-semibold">{label}</span>
        <span className="block text-sm text-muted-foreground">
          {description}
        </span>
      </span>
      <input
        type="checkbox"
        className="size-6 shrink-0 accent-primary"
        checked={checked}
        onChange={onChange}
      />
    </label>
  );
}

function placeLabel(orchidGroup: OrchidGroup) {
  return [
    `${orchidGroup.physicalBedNumber}다이`,
    orchidGroup.bedZoneName,
    formatCellRange(orchidGroup),
  ]
    .filter(Boolean)
    .join(" ");
}

function HouseGroupList({
  groups,
  loading,
  error,
  screen,
  onOpen,
}: {
  groups: OrchidGroup[];
  loading: boolean;
  error?: string;
  screen: OrchidManagementScreen;
  onOpen: (orchidGroup: OrchidGroup) => void;
}) {
  const [search, setSearch] = useState("");
  const { multiSelection } = screen;
  const query = search.trim().toLocaleLowerCase("ko-KR");
  const shown = query
    ? groups.filter((group) =>
        [group.varietyName, group.genus, group.potSize, group.status]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("ko-KR")
          .includes(query),
      )
    : groups;

  return (
    <section
      aria-label="난 묶음 목록"
      className="flex min-h-0 flex-1 flex-col gap-2"
    >
      <div className="flex shrink-0 gap-2">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-input bg-white px-3 focus-within:border-primary">
          <Search
            size={18}
            aria-hidden="true"
            className="shrink-0 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="난 묶음 검색"
            placeholder="품종, 규격, 상태"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        <button
          type="button"
          aria-pressed={multiSelection.enabled}
          onClick={() => {
            screen.clearMapCellRangePick();
            screen.setShowBulkCorrection(false);
            multiSelection.toggleEnabled();
          }}
          className={cn(
            "h-11 shrink-0 rounded-md border px-3 text-sm font-semibold",
            multiSelection.enabled
              ? "border-primary bg-success-soft text-primary-strong"
              : // Phones have nothing to do with a selection; keep only the way out of it.
                "border-input bg-white max-md:hidden",
          )}
        >
          다중 선택
        </button>
      </div>
      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain pb-2">
        {loading ? (
          <li role="status" className="py-6 text-center text-sm">
            난 묶음을 불러오는 중입니다.
          </li>
        ) : error ? (
          <li role="alert" className="py-6 text-center text-sm">
            {error}
          </li>
        ) : shown.length === 0 ? (
          <li className="py-6 text-center text-sm text-muted-foreground">
            표시할 난 묶음이 없습니다.
            {query ? (
              <span className="mt-1 block">
                이 동에서만 찾습니다. 농장 전체는{" "}
                <Link
                  href="/farm-status"
                  className="font-semibold text-primary-strong underline"
                >
                  농장 현황
                </Link>
                에서 검색할 수 있습니다.
              </span>
            ) : null}
          </li>
        ) : (
          shown.map((group) => {
            const checked = multiSelection.selectedIds.has(group.id);
            return (
              <li key={group.id}>
                <button
                  type="button"
                  aria-pressed={multiSelection.enabled ? checked : undefined}
                  onClick={() => onOpen(group)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md border bg-white px-3.5 py-3 text-left",
                    checked
                      ? "border-2 border-primary bg-success-soft"
                      : "border-border",
                  )}
                >
                  {multiSelection.enabled ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-[22px] shrink-0 items-center justify-center rounded border-2",
                        checked
                          ? "border-primary bg-primary text-white"
                          : "border-input bg-white",
                      )}
                    >
                      {checked ? "✓" : null}
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-base font-bold">
                        {group.varietyName}
                      </span>
                      <span className="shrink-0 text-sm font-bold tabular-nums">
                        {group.quantity.toLocaleString("ko-KR")}
                        <span className="text-xs font-medium text-muted-foreground">
                          분
                        </span>
                      </span>
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2 text-xs text-foreground-subtle">
                      <span className="truncate">
                        {formatOrchidMeta(group) || "-"}
                        {group.statusCategory === "NORMAL"
                          ? ""
                          : ` · ${group.status}`}
                      </span>
                      <span className="shrink-0">{placeLabel(group)}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}

function HouseSummary({
  groups,
  loading,
}: {
  groups: OrchidGroup[];
  loading: boolean;
}) {
  const quantity = groups.reduce((sum, group) => sum + group.quantity, 0);
  return (
    <footer className="flex shrink-0 items-center gap-3 rounded-md border border-border bg-white px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold tabular-nums">
          {loading
            ? "불러오는 중…"
            : `${groups.length}개 · ${quantity.toLocaleString("ko-KR")}분`}
        </p>
        <p className="text-xs text-muted-foreground">
          난 묶음 추가·이동 배치·일괄 보정·삭제는 PC나 가로로 눕힌 태블릿에서 할
          수 있습니다.
        </p>
      </div>
    </footer>
  );
}

function MultiSelectionBar({ screen }: { screen: OrchidManagementScreen }) {
  const groups = screen.multiSelection.selectedOrchidGroups;
  const ids = groups.map((group) => group.id);
  const quantity = groups.reduce((sum, group) => sum + group.quantity, 0);
  return (
    <footer className="shrink-0 rounded-md border border-border bg-white px-3 pt-2.5 pb-3 shadow-[0_-4px_16px_rgba(31,42,36,0.06)]">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-bold tabular-nums">
          {groups.length}개 선택 · {quantity.toLocaleString("ko-KR")}분
        </span>
        <button
          type="button"
          className="h-8 px-1 font-semibold text-primary-strong disabled:opacity-40"
          disabled={groups.length === 0}
          onClick={screen.multiSelection.clear}
        >
          선택 해제
        </button>
      </div>
      <p className="text-xs text-muted-foreground md:hidden">
        작업 기록·자리 이동은 PC·태블릿에서 할 수 있습니다.
      </p>
      <div className="grid grid-cols-2 gap-2 max-md:hidden">
        <Button
          type="button"
          className="h-12"
          disabled={groups.length === 0}
          onClick={() => screen.openWorkRegistration(ids)}
        >
          작업 기록 추가
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-12 border-primary text-primary-strong"
          disabled={groups.length === 0}
          onClick={() => screen.openWorkRegistration(ids, "MOVEMENT")}
        >
          자리 이동
        </Button>
      </div>
    </footer>
  );
}

function OrchidGroupSheet({
  screen,
  orchidGroup,
  onClose,
}: {
  screen: OrchidManagementScreen;
  orchidGroup: OrchidGroup | null;
  onClose: () => void;
}) {
  const { orchidManagement } = screen;
  const history = orchidManagement.orchidGroupHistory.slice(0, 3);
  return (
    <Dialog
      open={orchidGroup != null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {orchidGroup ? (
        <SheetContent>
          <div className="flex items-center gap-2">
            <DialogTitle className="line-clamp-2 min-w-0 text-lg font-bold">
              {orchidGroup.varietyName}
            </DialogTitle>
            <OrchidStatusBadge
              category={orchidGroup.statusCategory}
              value={orchidGroup.status}
            />
            <DialogClose
              aria-label="닫기"
              className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-md text-foreground-subtle"
            >
              <X size={22} aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="-mt-2 text-sm text-muted-foreground">
            #{orchidGroup.id} · {orchidGroup.houseNumber}동{" "}
            {placeLabel(orchidGroup)}
            {orchidGroup.genus ? ` · ${orchidGroup.genus}` : ""}
          </DialogDescription>
          <dl className="grid grid-cols-[1.35fr_1fr_1fr] gap-2">
            {[
              {
                label: "수량",
                value: `${orchidGroup.quantity.toLocaleString("ko-KR")}분`,
                strong: true,
              },
              { label: "규격", value: orchidGroup.potSize ?? "-" },
              {
                label: "년생",
                value: orchidGroup.ageYear ? `${orchidGroup.ageYear}년생` : "-",
              },
            ].map((metric) => (
              <div
                key={metric.label}
                className={cn(
                  "rounded-md px-3 py-2.5",
                  metric.strong ? "bg-success-soft" : "bg-muted",
                )}
              >
                <dt
                  className={cn(
                    "text-xs",
                    metric.strong
                      ? "text-primary-strong"
                      : "text-muted-foreground",
                  )}
                >
                  {metric.label}
                </dt>
                <dd
                  className={cn(
                    "text-lg font-bold whitespace-nowrap tabular-nums",
                    metric.strong && "text-primary-strong",
                  )}
                >
                  {metric.value}
                </dd>
              </div>
            ))}
          </dl>
          {orchidGroup.memo ? (
            <p className="text-sm text-foreground-subtle">{orchidGroup.memo}</p>
          ) : null}
          <section aria-label="최근 작업">
            <h3 className="mb-1 text-sm font-bold">최근 작업</h3>
            {orchidManagement.orchidGroupHistoryLoading ? (
              <p role="status" className="py-2 text-sm text-muted-foreground">
                불러오는 중…
              </p>
            ) : history.length ? (
              <ul className="divide-y divide-border border-y border-border">
                {history.map((item) => (
                  <li
                    key={`${item.sourceKind}-${item.workOperationId}`}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="min-w-0 truncate">
                      {item.title || item.workType}
                    </span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {item.workDate}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">
                작업 기록이 없습니다.
              </p>
            )}
          </section>
          <div className="grid grid-cols-2 gap-2 max-md:hidden">
            <Button
              type="button"
              className="h-12 text-base"
              onClick={() => {
                onClose();
                screen.openWorkRegistration([orchidGroup.id]);
              }}
            >
              작업 기록 추가
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 border-primary text-base text-primary-strong"
              onClick={() => {
                onClose();
                screen.openWorkRegistration([orchidGroup.id], "MOVEMENT");
              }}
            >
              자리 이동
            </Button>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            <span className="md:hidden">
              작업 기록·자리 이동은 PC·태블릿에서 할 수 있습니다.{" "}
            </span>
            수정·복사·삭제·실사 수량 조정과 전체 작업 이력은 PC나 가로로 눕힌
            태블릿에서 할 수 있습니다.
          </p>
        </SheetContent>
      ) : null}
    </Dialog>
  );
}
