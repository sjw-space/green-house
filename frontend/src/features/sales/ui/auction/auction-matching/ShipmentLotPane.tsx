import { shipmentKey } from "./auctionMatchingQueries";
import { BatchControls } from "./BatchControls";
import { PaneHead } from "./PaneHead";
import type { BatchNavigation } from "./useMatchingBatches";
import { useEffect, useRef, useState, type RefObject } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { formatShortDate } from "@/shared/lib/dateFormat";
import {
  auctionStageLabel,
  auctionStageTone,
} from "../../../lib/auctionDisplay";
import type { MatchingShipmentGroup } from "./auctionMatchingQueries";
import {
  CollapsedGroupNotice,
  ConnectionBoundaryOverlay,
} from "./ConnectionBoundaryOverlay";
import type { BoundaryTarget, ConnectionBoundary } from "./connectionGeometry";
import type { RegisterMatchingRow } from "./useConnectionPositions";
import {
  formatAmount,
  groupButton,
  matchingRow,
  matchingTable,
  pane,
  scrollPane,
  searchKey,
  type LotCandidateLabel,
} from "./matchingPaneStyles";

const COLUMNS = 6;
/** Beside the name; in a narrow list in place of the stage, so that the name can still be read. */
const candidateTag =
  "shrink-0 rounded-sm border border-[#a9c6e6] bg-white px-1 text-meta leading-4.5 font-semibold text-info";
const stageColors: Record<string, string> = {
  blue: "text-info",
  orange: "text-warning",
  red: "text-destructive",
};

export function ShipmentLotPane({
  groups,
  selectedId,
  pending,
  candidates,
  viewport,
  boundaries,
  navigation,
  highlighted,
  connected,
  onJump,
  onScroll,
  register,
  onSelect,
}: {
  groups: MatchingShipmentGroup[];
  selectedId: number | null;
  pending: boolean;
  candidates: ReadonlyMap<number, LotCandidateLabel>;
  viewport: RefObject<HTMLDivElement | null>;
  boundaries: ConnectionBoundary[];
  navigation: BatchNavigation;
  highlighted: ReadonlySet<number>;
  connected: ReadonlySet<number>;
  onJump: (target: BoundaryTarget) => void;
  onScroll: () => void;
  register: RegisterMatchingRow;
  onSelect: (id: number, date: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [waitingOnly, setWaitingOnly] = useState(false);
  const [revealedSelection, setRevealedSelection] = useState<number | null>(
    null,
  );
  const { closed, toggleGroup } = navigation;
  const requestedScroll = useRef(selectedId);
  const query = searchKey(search);
  const shown = groups.flatMap((group) => {
    const lots = (group.lots ?? []).filter(
      (lot) =>
        (lot.lotId === selectedId && lot.lotId === revealedSelection) ||
        ((!waitingOnly || (lot.waiting ?? 0) > 0) &&
          searchKey(
            `${group.slipId ?? group.shipmentId} ${lot.lotId} ${lot.variety} ${lot.genus} ${lot.grade ?? ""}`,
          ).includes(query)),
    );
    return lots.length ? [{ ...group, lots }] : [];
  });
  const lotCount = shown.reduce((count, group) => count + group.lots.length, 0);
  const slipCount = shown.filter((group) => group.slipId != null).length;
  const withoutSlipCount = shown.length - slipCount;

  useEffect(() => {
    if (selectedId == null || requestedScroll.current !== selectedId) return;
    const container = viewport.current;
    const row = container?.querySelector(`[data-lot-id="${selectedId}"]`);
    if (!container || !row) return;
    const viewportBounds = container.getBoundingClientRect();
    const rowBounds = row.getBoundingClientRect();
    if (
      rowBounds.top < viewportBounds.top + 64 ||
      rowBounds.bottom > viewportBounds.bottom
    )
      container.scrollBy({ top: rowBounds.top - viewportBounds.top - 68 });
    requestedScroll.current = null;
  }, [selectedId, viewport]);

  function jump(target: BoundaryTarget) {
    if (target.source === "selection") setRevealedSelection(target.targetId);
    onJump(target);
  }

  return (
    <section className={pane} aria-label="출하 품목 목록">
      <PaneHead
        title="출하 품목"
        counts={`전표 ${formatAmount(slipCount)}건 · 품목 ${formatAmount(lotCount)}개${
          withoutSlipCount > 0
            ? ` · 전표 없는 출하 ${formatAmount(withoutSlipCount)}건`
            : ""
        }`}
        shortCounts={`${formatAmount(shown.length)}건 · ${formatAmount(lotCount)}품목`}
        filterLabel="대기만"
        filter={waitingOnly}
        onFilter={(checked) => {
          setRevealedSelection(null);
          setWaitingOnly(checked);
        }}
        searchLabel="출하 품목 검색"
        placeholder="번호, 전표, 품종"
        search={search}
        onSearch={(text) => {
          setRevealedSelection(null);
          setSearch(text);
        }}
      />
      <div
        ref={viewport}
        {...navigation.edgeEvents}
        onScroll={onScroll}
        className={scrollPane}
        tabIndex={0}
      >
        <table className={matchingTable}>
          <colgroup>
            <col className="w-18 @min-[36rem]:w-23" />
            <col />
            <col className="w-8 @min-[22rem]:w-9 @min-[36rem]:w-15" />
            <col className="w-18 @min-[22rem]:w-19 @min-[36rem]:w-27" />
            <col className="w-7.5 @min-[22rem]:w-9 @min-[36rem]:w-15" />
            <col className="w-11 @min-[22rem]:w-12 @min-[36rem]:w-20" />
          </colgroup>
          <thead className="sticky top-0 z-10">
            <tr>
              <th scope="col" className="pl-8.5!">
                번호
              </th>
              <th scope="col">품종</th>
              <th scope="col">등급</th>
              <th scope="col">상태</th>
              <th scope="col" className="text-right!">
                대기
              </th>
              <th scope="col" className="pr-3! text-right!">
                출하
              </th>
            </tr>
          </thead>
          {shown.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={COLUMNS} className="px-4! text-label">
                  표시할 출하 품목이 없습니다.
                </td>
              </tr>
            </tbody>
          )}
          {shown.map((group) => {
            const groupId = group.shipmentId ?? 0;
            const key = shipmentKey(group.shipmentDate ?? "", groupId);
            const expanded = !closed.has(key);
            const Icon = expanded ? ChevronDown : ChevronRight;
            const ids = group.lots.flatMap(({ lotId }) => lotId ?? []);
            const selectedGroup = group.lots.some(
              (lot) => lot.lotId === selectedId,
            );
            return (
              <tbody key={groupId} data-match-group-key={key}>
                <tr
                  data-match-anchor={`group-${groupId}`}
                  className="bg-[#f7f9f6]"
                >
                  <th
                    colSpan={COLUMNS}
                    scope="rowgroup"
                    className="h-8! p-0! font-normal"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggleGroup(key)}
                      className={groupButton}
                    >
                      <Icon
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 text-foreground-subtle"
                      />
                      <strong className="font-semibold">
                        {group.slipId == null
                          ? `출하 #${groupId}`
                          : `전표 #${group.slipId}`}
                      </strong>
                      <span className="text-meta text-label">
                        {formatShortDate(group.shipmentDate)}
                      </span>
                      <span className="ml-auto flex gap-2 text-meta text-label">
                        {selectedGroup && (
                          <strong className="font-semibold text-primary-strong">
                            선택
                          </strong>
                        )}
                        <span>
                          {group.processedCount ?? 0}/
                          {groups.find(
                            (candidate) => candidate.shipmentId === groupId,
                          )?.lots?.length ?? 0}{" "}
                          처리
                        </span>
                      </span>
                    </button>
                  </th>
                </tr>
                {!expanded && (
                  <CollapsedGroupNotice
                    side="lot"
                    columns={COLUMNS}
                    connectedIds={ids.filter((id) => connected.has(id))}
                    selectedIds={ids.filter((id) => id === selectedId)}
                    onJump={jump}
                  />
                )}
                {group.lots.map((lot) => {
                  const id = lot.lotId;
                  if (id == null) return null;
                  const selected = id === selectedId;
                  const candidate = candidates.get(id);
                  const done = lot.waiting === 0 && !selected;
                  const stage = lot.stage ?? "";
                  return (
                    <tr
                      key={id}
                      hidden={!expanded}
                      data-match-anchor={`row-${id}`}
                      ref={(node) => register("lot", id, node)}
                      data-lot-id={id}
                      className={cn(
                        matchingRow({
                          selected,
                          highlighted: highlighted.has(id),
                          done,
                        }),
                        !pending && "cursor-pointer",
                      )}
                      onClick={() => {
                        if (!pending) onSelect(id, key);
                      }}
                    >
                      <th
                        scope="row"
                        className="py-0! pr-0! pl-3! text-left font-normal"
                      >
                        <button
                          type="button"
                          aria-pressed={selected}
                          aria-label={
                            candidate
                              ? `출하 품목 #${id} 선택, ${candidate} 품목`
                              : `출하 품목 #${id} 선택`
                          }
                          className="flex h-8 w-full items-center gap-1.5 rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                          disabled={pending}
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelect(id, key);
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-3.5 shrink-0 rounded-full bg-white",
                              selected
                                ? "border-4 border-primary"
                                : "border border-neutral",
                            )}
                          />
                          #{id}
                        </button>
                      </th>
                      <td>
                        <span className="flex items-center gap-1.5">
                          <span
                            className="min-w-0 truncate"
                            title={[lot.variety, lot.genus]
                              .filter(Boolean)
                              .join(" · ")}
                          >
                            <span
                              className={done ? undefined : "font-semibold"}
                            >
                              {lot.variety}
                            </span>
                            {lot.genus && (
                              <span className="ml-1.5 hidden text-label @min-[30rem]:inline">
                                {lot.genus}
                              </span>
                            )}
                          </span>
                          {candidate && (
                            <span
                              className={cn(
                                candidateTag,
                                "hidden @min-[22rem]:inline",
                              )}
                            >
                              {candidate}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="truncate" title={lot.grade}>
                        {lot.grade}
                      </td>
                      <td
                        className={cn(
                          "truncate text-meta",
                          stageColors[auctionStageTone(stage)],
                        )}
                        title={auctionStageLabel(stage)}
                      >
                        {candidate && (
                          <span
                            className={cn(candidateTag, "@min-[22rem]:hidden")}
                          >
                            {candidate}
                          </span>
                        )}
                        <span
                          className={
                            candidate ? "hidden @min-[22rem]:inline" : undefined
                          }
                        >
                          {auctionStageLabel(stage)}
                        </span>
                      </td>
                      <td
                        className={cn(
                          "px-0! text-right",
                          (lot.waiting ?? 0) > 0 && "font-semibold",
                        )}
                        title={`출하 ${formatAmount(lot.shipped)} · 판매 ${formatAmount(lot.sold)} · 대기 ${formatAmount(lot.waiting)}`}
                      >
                        {formatAmount(lot.waiting)}
                      </td>
                      <td className="pr-3! pl-0! text-right">
                        {formatAmount(lot.shipped)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            );
          })}
        </table>
      </div>
      <BatchControls navigation={navigation} />
      <ConnectionBoundaryOverlay boundaries={boundaries} onJump={jump} />
    </section>
  );
}
