import { resultKey } from "./auctionMatchingQueries";
import { BatchControls } from "./BatchControls";
import { PaneHead } from "./PaneHead";
import type { BatchNavigation } from "./useMatchingBatches";
import { useState, type RefObject } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { formatShortDate } from "@/shared/lib/dateFormat";
import type {
  MatchingAuctionGroup,
  MatchingConnection,
  MatchingResult,
} from "./auctionMatchingQueries";
import type { RegisterMatchingRow } from "./useConnectionPositions";
import {
  CollapsedGroupNotice,
  ConnectionBoundaryOverlay,
} from "./ConnectionBoundaryOverlay";
import type { BoundaryTarget, ConnectionBoundary } from "./connectionGeometry";
import {
  formatAmount,
  groupButton,
  matchingRow,
  matchingTable,
  pane,
  scrollPane,
  searchKey,
} from "./matchingPaneStyles";

const COLUMNS = 9;

export const resultStateLabels = {
  UNLINKED: "미연결",
  REVIEW_REQUIRED: "판독 검토",
  FAILED: "유찰",
  LINKED: "연결 완료",
  CORRECTION_REQUIRED: "정정 필요",
} satisfies Record<NonNullable<MatchingResult["state"]>, string>;

export function AuctionResultPane({
  groups,
  selected,
  focusedResultId,
  links,
  viewport,
  boundaries,
  navigation,
  onFocus,
  highlighted,
  connected,
  onJump,
  onScroll,
  register,
  canSelect,
  onToggle,
}: {
  groups: MatchingAuctionGroup[];
  selected: ReadonlySet<number>;
  focusedResultId?: number;
  links: ReadonlyMap<number, MatchingConnection[]>;
  viewport: RefObject<HTMLDivElement | null>;
  boundaries: ConnectionBoundary[];
  navigation: BatchNavigation;
  onFocus: (row: MatchingResult, date: string, key: string) => void;
  highlighted: ReadonlySet<number>;
  connected: ReadonlySet<number>;
  onJump: (target: BoundaryTarget) => void;
  onScroll: () => void;
  register: RegisterMatchingRow;
  canSelect: (result: MatchingResult, date: string) => boolean;
  onToggle: (row: MatchingResult, date: string, key: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [unlinkedOnly, setUnlinkedOnly] = useState(false);
  const [revealedSelection, setRevealedSelection] = useState<number | null>(
    null,
  );
  const { closed, toggleGroup } = navigation;
  const query = searchKey(search);
  const shown = groups.flatMap((group) => {
    const results = (group.results ?? []).filter((row) => {
      if (
        row.resultId != null &&
        row.resultId === revealedSelection &&
        selected.has(row.resultId)
      )
        return true;
      const linked = links.get(row.resultId ?? 0) ?? [];
      return (
        (!unlinkedOnly || linked.length === 0) &&
        searchKey(
          `${row.auctionNumber} ${row.item} ${row.variety ?? ""} ${row.grade ?? ""} ${row.memo ?? ""} ${linked.map((edge) => edge.lotId).join(" ")}`,
        ).includes(query)
      );
    });
    return results.length
      ? [{ ...group, total: group.results?.length ?? 0, results }]
      : [];
  });
  const resultCount = shown.reduce(
    (count, group) => count + group.results.length,
    0,
  );

  function jump(target: BoundaryTarget) {
    if (target.source === "selection") setRevealedSelection(target.targetId);
    onJump(target);
  }

  return (
    <section className={pane} aria-label="경매 결과 목록">
      <PaneHead
        title="경매 결과"
        counts={`묶음 ${formatAmount(shown.length)}개 · 결과 ${formatAmount(resultCount)}행`}
        shortCounts={`${formatAmount(shown.length)}일 · ${formatAmount(resultCount)}건`}
        filterLabel="미연결만"
        filter={unlinkedOnly}
        onFilter={(checked) => {
          setRevealedSelection(null);
          setUnlinkedOnly(checked);
        }}
        searchLabel="경매 결과 검색"
        placeholder="번호, 품종, 메모"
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
            <col className="w-8" />
            <col className="w-6 @min-[26rem]:w-7 @min-[40rem]:w-9" />
            <col className="w-16.5 @min-[26rem]:w-17 @min-[40rem]:w-23" />
            <col />
            <col className="w-8 @min-[26rem]:w-9 @min-[40rem]:w-15" />
            <col className="w-px @min-[40rem]:w-30" />
            <col className="w-8 @min-[26rem]:w-9 @min-[40rem]:w-14" />
            <col className="w-12 @min-[26rem]:w-13 @min-[40rem]:w-21" />
            <col className="w-17 @min-[26rem]:w-18 @min-[40rem]:w-23" />
          </colgroup>
          <thead className="sticky top-0 z-10">
            <tr>
              <th scope="col" className="relative">
                <span className="sr-only">선택</span>
              </th>
              <th
                scope="col"
                className="px-0! text-right!"
                title="결과지에서 위부터 센 줄 번호"
              >
                No.
              </th>
              <th scope="col" className="pl-2.5!">
                경매번호
              </th>
              <th scope="col">품종</th>
              <th scope="col">등급</th>
              <th scope="col" className="px-0!">
                <span className="hidden @min-[40rem]:inline">메모</span>
              </th>
              <th scope="col" className="px-0! text-right!">
                수량
              </th>
              <th scope="col" className="px-0! text-right!">
                단가
              </th>
              <th scope="col" className="pl-3!">
                연결
              </th>
            </tr>
          </thead>
          {shown.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={COLUMNS} className="px-4! text-muted-foreground">
                  표시할 경매 결과가 없습니다.
                </td>
              </tr>
            </tbody>
          )}
          {shown.map((group) => {
            const groupId = resultKey(group.auctionDate ?? "");
            const expanded = !closed.has(groupId);
            const Icon = expanded ? ChevronDown : ChevronRight;
            const ids = group.results.flatMap(({ resultId }) => resultId ?? []);
            return (
              <tbody key={groupId} data-match-group-key={groupId}>
                <tr className="bg-panel" data-match-anchor={`group-${groupId}`}>
                  <th
                    colSpan={COLUMNS}
                    scope="rowgroup"
                    className="h-8! p-0! font-normal"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggleGroup(groupId)}
                      className={groupButton}
                    >
                      <Icon
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 text-foreground-subtle"
                      />
                      <strong className="font-semibold">
                        경매 {formatShortDate(group.auctionDate)}
                      </strong>
                      <span className="ml-auto text-meta text-muted-foreground">
                        {group.linkedCount ?? 0}/{group.total} 연결
                      </span>
                    </button>
                  </th>
                </tr>
                {!expanded && (
                  <CollapsedGroupNotice
                    side="result"
                    columns={COLUMNS}
                    connectedIds={ids.filter((id) => connected.has(id))}
                    selectedIds={ids.filter((id) => selected.has(id))}
                    onJump={jump}
                  />
                )}
                {group.results.map((row) => {
                  const id = row.resultId;
                  if (id == null) return null;
                  const checked = selected.has(id);
                  const focused = id === focusedResultId;
                  const enabled = canSelect(row, group.auctionDate ?? "");
                  const done = !checked && row.selectable !== true;
                  const name = row.variety || row.item || "미확인";
                  const item = row.variety ? row.item : undefined;
                  const memo = row.memo?.trim();
                  return (
                    <tr
                      key={id}
                      hidden={!expanded}
                      data-match-anchor={`row-${id}`}
                      ref={(node) => {
                        register("result", id, node);
                      }}
                      className={cn(
                        matchingRow({
                          selected: checked,
                          highlighted: highlighted.has(id),
                          done,
                        }),
                        "cursor-pointer",
                      )}
                      onClick={() => {
                        onFocus(row, group.auctionDate ?? "", groupId);
                      }}
                    >
                      <td className="relative pr-0! pl-3!">
                        <label
                          className={`flex items-center before:absolute before:inset-0 ${enabled ? "cursor-pointer" : "cursor-not-allowed"}`}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            className="relative size-4 [cursor:inherit] accent-primary"
                            aria-label={`${row.auctionNumber} 선택`}
                            checked={checked}
                            disabled={!enabled}
                            onChange={() =>
                              onToggle(row, group.auctionDate ?? "", groupId)
                            }
                          />
                        </label>
                      </td>
                      <SheetRowCell sheet={row.sheet} />
                      <th
                        scope="row"
                        className="py-0! pr-0! pl-2.5! text-left font-normal"
                      >
                        <button
                          type="button"
                          aria-pressed={focused}
                          className="block h-8 w-full truncate rounded-sm text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                          onClick={(event) => {
                            event.stopPropagation();
                            onFocus(row, group.auctionDate ?? "", groupId);
                          }}
                        >
                          {row.auctionNumber}
                        </button>
                      </th>
                      <td
                        title={[name, item, memo].filter(Boolean).join(" · ")}
                      >
                        <span className="flex h-5 flex-wrap items-baseline gap-x-1.5 overflow-hidden">
                          <span
                            className={cn(
                              "max-w-full shrink-0 truncate",
                              !done && "font-semibold",
                            )}
                          >
                            {name}
                          </span>
                          {item && (
                            <span className="hidden max-w-full shrink-0 truncate text-muted-foreground @min-[30rem]:inline">
                              {item}
                            </span>
                          )}
                          {/* Gives way before the name does. Without room for a letter and `…` it drops to the hidden line. */}
                          {memo && (
                            <span className="min-w-7 flex-[1_1_1.75rem] truncate text-meta text-muted-foreground @min-[40rem]:hidden">
                              {memo}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="truncate" title={row.grade}>
                        {row.grade}
                      </td>
                      <td
                        className="truncate px-0! text-muted-foreground"
                        title={memo}
                      >
                        <span className="hidden @min-[40rem]:inline">
                          {memo}
                        </span>
                      </td>
                      <td
                        className={cn(
                          "px-0! text-right",
                          !done && "font-semibold",
                        )}
                      >
                        {formatAmount(row.quantity)}
                      </td>
                      <td className="px-0! text-right">
                        {row.unitPrice ? formatAmount(row.unitPrice) : "–"}
                      </td>
                      <LinkCell
                        row={row}
                        links={links.get(id) ?? []}
                        highlighted={highlighted.has(id)}
                      />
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

/** Which line of the sheet it is, counted from the top, to find it on the paper. */
function SheetRowCell({ sheet }: { sheet: MatchingResult["sheet"] }) {
  const page = sheet?.page ?? 1;
  return (
    <td
      className="px-0! text-right text-meta text-muted-foreground"
      title={sheet?.row == null ? undefined : `${page}쪽 ${sheet.row}행`}
    >
      {sheet?.row == null ? "–" : page > 1 ? `${page}-${sheet.row}` : sheet.row}
    </td>
  );
}

/** The lots a result is joined to, or why it is not joined yet. */
function LinkCell({
  row,
  links,
  highlighted,
}: {
  row: MatchingResult;
  links: MatchingConnection[];
  highlighted: boolean;
}) {
  const state = row.state ?? "REVIEW_REQUIRED";
  const correction = state === "CORRECTION_REQUIRED";
  const label = state === "UNLINKED" ? "" : resultStateLabels[state];
  const [first] = links;
  return (
    <td
      className="truncate pr-1! pl-3! text-meta"
      title={[
        ...links.map(({ lotId, quantity }) => `#${lotId} ${quantity}분`),
        ...(correction || !first ? [label] : []),
      ]
        .filter(Boolean)
        .join(" · ")}
    >
      {first ? (
        <>
          <span
            className={cn(highlighted && "font-semibold text-primary-strong")}
          >
            #{first.lotId}
          </span>
          {correction ? (
            <span className="ml-1 font-semibold text-warning">
              정정<span className="sr-only"> 필요</span>
            </span>
          ) : (
            links.length > 1 && ` 외 ${links.length - 1}`
          )}
        </>
      ) : (
        <span
          className={cn(
            (correction || state === "REVIEW_REQUIRED") && "text-warning",
          )}
        >
          {label}
        </span>
      )}
    </td>
  );
}
