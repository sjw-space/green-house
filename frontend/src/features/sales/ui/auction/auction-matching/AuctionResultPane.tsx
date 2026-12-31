import { resultKey } from "./auctionMatchingQueries";
import { BatchControls } from "./BatchControls";
import { PaneColumnNames } from "./PaneColumnNames";
import type { BatchNavigation } from "./useMatchingBatches";
import { Fragment, useState, type RefObject } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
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
  cell,
  formatAmount,
  input,
  matchingRowBorders,
  pane,
  scrollPane,
  searchKey,
  subline,
} from "./matchingPaneStyles";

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
    <section
      className={`${pane} col-start-3 row-start-1`}
      aria-label="경매 결과 목록"
    >
      <div className="space-y-2 border-b border-border p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3 className="text-sm font-bold">경매 결과</h3>
            <span className="text-xs text-[#5c6960] tabular-nums">
              묶음 {formatAmount(shown.length)}개 · 결과{" "}
              {formatAmount(resultCount)}행
            </span>
          </div>
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-[#5c6960]">
            <input
              type="checkbox"
              className="accent-primary"
              checked={unlinkedOnly}
              onChange={(event) => {
                setRevealedSelection(null);
                setUnlinkedOnly(event.target.checked);
              }}
            />
            미연결만
          </label>
        </div>
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setRevealedSelection(null);
            setSearch(event.target.value);
          }}
          className={`${input} w-full`}
          aria-label="경매 결과 검색"
          placeholder="경매번호, 품목·품종, 메모"
        />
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
            표시할 경매 결과가 없습니다.
          </p>
        )}
        <table className="w-full table-fixed border-separate border-spacing-0 text-xs">
          <colgroup>
            <col className="w-7" />
            <col className="w-19" />
            <col />
            <col className="w-[64px]" />
          </colgroup>
          <PaneColumnNames
            names={[
              "선택",
              "경매번호 / 연결",
              "품목 / 메모·등급",
              "수량 / 단가",
            ]}
          />
          {shown.map((group) => {
            const groupId = resultKey(group.auctionDate ?? "");
            const expanded = !closed.has(groupId);
            const Icon = expanded ? ChevronDown : ChevronRight;
            const ids = group.results.flatMap(({ resultId }) => resultId ?? []);
            return (
              <tbody key={groupId} data-match-group-key={groupId}>
                <tr className="bg-muted" data-match-anchor={`group-${groupId}`}>
                  <th colSpan={4} scope="rowgroup">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggleGroup(groupId)}
                      className="flex w-full items-center gap-1.5 px-2 py-2 text-left text-xs"
                    >
                      <Icon size={14} aria-hidden="true" />
                      <strong>{group.auctionDate}</strong>
                      <span className="ml-auto whitespace-nowrap text-[#5c6960]">
                        {group.linkedCount ?? 0}/{group.total} 연결
                      </span>
                    </button>
                  </th>
                </tr>
                {!expanded && (
                  <CollapsedGroupNotice
                    side="result"
                    columns={4}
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
                  const connected = links.get(id) ?? [];
                  const name = row.variety || row.item || "미확인";
                  const details = [
                    row.variety ? row.item : undefined,
                    row.memo?.trim(),
                    row.grade,
                  ].filter((text) => text);
                  return (
                    <tr
                      key={id}
                      hidden={!expanded}
                      data-match-anchor={`row-${id}`}
                      ref={(node) => {
                        register("result", id, node);
                      }}
                      className={`${matchingRowBorders(checked)} ${checked || highlighted.has(id) ? "bg-success-soft" : "hover:bg-secondary"} cursor-pointer`}
                      onClick={() => {
                        onFocus(row, group.auctionDate ?? "", groupId);
                      }}
                    >
                      <td className={`${cell} relative`}>
                        <label
                          className={`before:absolute before:inset-0 ${enabled ? "cursor-pointer" : "cursor-not-allowed"}`}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            className="relative [cursor:inherit] accent-primary"
                            aria-label={`${row.auctionNumber} 선택`}
                            checked={checked}
                            disabled={!enabled}
                            onChange={() =>
                              onToggle(row, group.auctionDate ?? "", groupId)
                            }
                          />
                        </label>
                      </td>
                      <th
                        scope="row"
                        className={`${cell} text-left font-medium`}
                      >
                        <button
                          type="button"
                          aria-pressed={focused}
                          className="block min-h-0 text-left leading-4 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-primary"
                          onClick={(event) => {
                            event.stopPropagation();
                            onFocus(row, group.auctionDate ?? "", groupId);
                          }}
                        >
                          {row.auctionNumber}
                        </button>
                        {connected.length
                          ? connected.map((edge) => (
                              <span
                                key={edge.lotId}
                                className={`${subline} font-normal text-[#246b38]`}
                                title={`출하 품목 #${edge.lotId} · ${edge.quantity}분`}
                              >
                                #{edge.lotId}
                              </span>
                            ))
                          : row.state !== "UNLINKED" && (
                              <span className={`${subline} font-normal`}>
                                {
                                  resultStateLabels[
                                    row.state ?? "REVIEW_REQUIRED"
                                  ]
                                }
                              </span>
                            )}
                        {row.state === "CORRECTION_REQUIRED" &&
                          connected.length > 0 && (
                            <span
                              className={`${subline} font-normal text-[#a64835]`}
                            >
                              정정 필요
                            </span>
                          )}
                      </th>
                      <td className={cell}>
                        <span
                          className="block truncate font-semibold"
                          title={name}
                        >
                          {name}
                        </span>
                        <span className={subline} title={details.join(" · ")}>
                          {details.map((text, index) => (
                            <Fragment key={index}>
                              {index > 0 && " · "}
                              <span>{text}</span>
                            </Fragment>
                          ))}
                        </span>
                      </td>
                      <td className={`${cell} pr-2 text-right`}>
                        <strong className="block">
                          {formatAmount(row.quantity)}분
                        </strong>
                        <span className={subline}>
                          {formatAmount(row.unitPrice)}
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
