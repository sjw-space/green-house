import { shipmentKey } from "./auctionMatchingQueries";
import { BatchControls } from "./BatchControls";
import { PaneColumnNames } from "./PaneColumnNames";
import type { BatchNavigation } from "./useMatchingBatches";
import { useEffect, useRef, useState, type RefObject } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { auctionStageLabel } from "../../../lib/auctionDisplay";
import type { MatchingShipmentGroup } from "./auctionMatchingQueries";
import {
  CollapsedGroupNotice,
  ConnectionBoundaryOverlay,
} from "./ConnectionBoundaryOverlay";
import type { BoundaryTarget, ConnectionBoundary } from "./connectionGeometry";
import type { RegisterMatchingRow } from "./useConnectionPositions";
import {
  cell,
  formatAmount,
  input,
  lotCandidateColors,
  matchingRowBorders,
  pane,
  scrollPane,
  searchKey,
  subline,
  type LotCandidateLabel,
} from "./matchingPaneStyles";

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
      rowBounds.top < viewportBounds.top + 32 ||
      rowBounds.bottom > viewportBounds.bottom
    )
      container.scrollBy({ top: rowBounds.top - viewportBounds.top - 36 });
    requestedScroll.current = null;
  }, [selectedId, viewport]);

  function jump(target: BoundaryTarget) {
    if (target.source === "selection") setRevealedSelection(target.targetId);
    onJump(target);
  }

  return (
    <section
      className={`${pane} col-start-1 row-start-1`}
      aria-label="출하 품목 목록"
    >
      <div className="space-y-2 border-b border-border p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3 className="text-sm font-bold">출하 품목</h3>
            <span className="text-xs text-[#5c6960] tabular-nums">
              전표 {formatAmount(slipCount)}건 · 품목 {formatAmount(lotCount)}개
              {withoutSlipCount > 0 &&
                ` · 전표 없는 출하 ${formatAmount(withoutSlipCount)}건`}
            </span>
          </div>
          <label className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-[#5c6960]">
            <input
              type="checkbox"
              className="accent-primary"
              checked={waitingOnly}
              onChange={(event) => {
                setRevealedSelection(null);
                setWaitingOnly(event.target.checked);
              }}
            />
            대기만
          </label>
        </div>
        <div className="flex gap-2">
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setRevealedSelection(null);
              setSearch(event.target.value);
            }}
            className={input}
            aria-label="출하 품목 검색"
            placeholder="번호, 전표, 품종"
          />
        </div>
      </div>
      <div
        ref={viewport}
        {...navigation.edgeEvents}
        onScroll={onScroll}
        className={scrollPane}
        tabIndex={0}
      >
        {shown.length === 0 && (
          <p className="p-3 text-xs text-muted-foreground">
            표시할 출하 품목이 없습니다.
          </p>
        )}
        <table className="w-full table-fixed border-separate border-spacing-0 text-xs">
          <colgroup>
            <col className="w-[92px]" />
            <col />
            <col className="w-[76px]" />
          </colgroup>
          <PaneColumnNames
            names={["번호 / 상태", "품종 / 속·등급", "대기 / 출하"]}
          />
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
                  className={selectedGroup ? "bg-success-soft" : "bg-muted"}
                >
                  <th colSpan={3} scope="rowgroup">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggleGroup(key)}
                      className="flex w-full items-center gap-1.5 px-2 py-2 text-left text-xs"
                    >
                      <Icon size={14} aria-hidden="true" />
                      <span className="flex min-w-0 flex-wrap gap-x-1.5 whitespace-nowrap">
                        <strong>
                          {group.slipId == null
                            ? `출하 #${groupId}`
                            : `전표 #${group.slipId}`}
                        </strong>
                        <span className="text-[#5c6960]">
                          {group.shipmentDate}
                        </span>
                        {selectedGroup && (
                          <span className="text-[#246b38]">선택</span>
                        )}
                      </span>
                      <span className="ml-auto whitespace-nowrap text-[#5c6960]">
                        {group.processedCount ?? 0}/
                        {groups.find(
                          (candidate) => candidate.shipmentId === groupId,
                        )?.lots?.length ?? 0}{" "}
                        처리
                      </span>
                    </button>
                  </th>
                </tr>
                {!expanded && (
                  <CollapsedGroupNotice
                    side="lot"
                    columns={3}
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
                  const background =
                    selected || (!candidate && highlighted.has(id))
                      ? "bg-success-soft"
                      : candidate
                        ? lotCandidateColors[candidate].background
                        : "hover:bg-secondary";
                  return (
                    <tr
                      key={id}
                      hidden={!expanded}
                      data-match-anchor={`row-${id}`}
                      ref={(node) => register("lot", id, node)}
                      data-lot-id={id}
                      className={`${matchingRowBorders(selected)} ${background} ${pending ? "" : "cursor-pointer"}`}
                      onClick={() => {
                        if (!pending) onSelect(id, key);
                      }}
                    >
                      <th scope="row" className={`${cell} text-left`}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          aria-label={
                            candidate
                              ? `출하 품목 #${id} 선택, ${candidate} 품목`
                              : `출하 품목 #${id} 선택`
                          }
                          className="flex min-h-0 items-center gap-1 leading-4 font-medium text-[#246b38] focus-visible:outline-2 focus-visible:outline-primary"
                          disabled={pending}
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelect(id, key);
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className={`size-2.5 shrink-0 rounded-full border border-primary ${selected ? "bg-primary" : "bg-white"}`}
                          />
                          #{id}
                        </button>
                        <span
                          className={`${subline} pl-3.5 font-normal ${lot.waiting === 0 ? "text-[#246b38]" : ""}`}
                        >
                          {auctionStageLabel(lot.stage ?? "")}
                        </span>
                      </th>
                      <td className={cell}>
                        <span
                          className="block truncate font-semibold"
                          title={lot.variety}
                        >
                          {lot.variety}
                        </span>
                        <span
                          className={subline}
                          title={[lot.genus, lot.grade]
                            .filter(Boolean)
                            .join(" · ")}
                        >
                          {[lot.genus, lot.grade].filter(Boolean).join(" · ")}
                        </span>
                      </td>
                      <td
                        className={`${cell} pr-2 text-right whitespace-nowrap`}
                        title={`출하 ${formatAmount(lot.shipped)} · 판매 ${formatAmount(lot.sold)} · 대기 ${formatAmount(lot.waiting)}`}
                      >
                        <span className="block">
                          대기 <strong>{formatAmount(lot.waiting)}</strong>
                        </span>
                        <span className={subline}>
                          출하 {formatAmount(lot.shipped)}
                        </span>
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
