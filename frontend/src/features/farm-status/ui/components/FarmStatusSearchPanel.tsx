"use client";

import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { type FocusEvent, useState } from "react";
import type { OrchidGroup } from "@/entities/farm/types";
import { OrchidGroupTable } from "@/entities/farm/ui/OrchidGroupTable";
import { RelatedGroupButton } from "@/entities/farm/ui/RelatedGroupButton";
import { InlineError } from "@/shared/ui/InlineError";
import type {
  FarmStatusSearchGroup,
  FarmStatusSearchState,
} from "../../model/types";

/** The search box over the map, with what it found in a panel that hangs below it. */
export function FarmStatusSearchPanel({
  currentSelectedOrchidGroupId,
  filters,
  hasActiveSearch,
  loading,
  groupError,
  groupLoading,
  groupSelectionPending,
  groups,
  results,
  selectedGroupKey,
  onClear,
  onSelectGroup,
  onSelectResult,
  onUpdateFilter,
}: {
  currentSelectedOrchidGroupId: number | null;
  filters: FarmStatusSearchState;
  hasActiveSearch: boolean;
  loading: boolean;
  groupError: string | null;
  groupLoading: boolean;
  groupSelectionPending: boolean;
  groups: FarmStatusSearchGroup[];
  results: OrchidGroup[];
  selectedGroupKey: string | null;
  onClear: () => void;
  onSelectGroup: (group: FarmStatusSearchGroup) => void;
  onSelectResult: (orchidGroup: OrchidGroup) => void;
  onUpdateFilter: <K extends keyof FarmStatusSearchState>(
    field: K,
    value: FarmStatusSearchState[K],
  ) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  /** A search that found nothing goes away with the focus. */
  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    if (
      hasActiveSearch &&
      !loading &&
      !groupLoading &&
      results.length === 0 &&
      groups.length === 0
    )
      onClear();
  }

  return (
    <section aria-label="난 묶음 검색" className="w-70" onBlur={handleBlur}>
      <div className="flex h-8 overflow-hidden rounded-sm border border-input bg-white focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
        <input
          aria-label="전체 농장 난 묶음 검색"
          className="min-w-0 flex-1 bg-transparent px-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
          placeholder="전체 농장 난 묶음 검색"
          type="text"
          value={filters.keyword}
          onChange={(event) => onUpdateFilter("keyword", event.target.value)}
        />
        {hasActiveSearch ? (
          <button
            type="button"
            className="shrink-0 border-l border-input px-2.5 text-sm text-foreground-subtle outline-none hover:bg-panel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            onClick={onClear}
          >
            초기화
          </button>
        ) : (
          <Search
            aria-hidden="true"
            className="pointer-events-none mr-2.5 size-4 shrink-0 self-center text-foreground-subtle"
          />
        )}
      </div>

      {hasActiveSearch ? (
        // As wide as the row over the map allows: the selection summary lies at its right.
        <div className="absolute top-9 left-0 z-10 flex max-h-[min(34rem,calc(100dvh-12rem))] w-100 max-w-full flex-col overflow-hidden rounded-sm border border-input bg-white">
          {groupLoading || groups.length > 0 || groupError ? (
            <div className="shrink-0 border-b border-border px-4 pt-2 pb-2.5">
              <h3 className="mb-1 text-meta text-muted-foreground">
                관련 그룹
              </h3>
              {groupLoading ? (
                <p className="text-sm text-muted-foreground">확인 중</p>
              ) : groups.length > 0 ? (
                // Three rows and a half: the cut one tells that there are more.
                <ul className="max-h-31.5 divide-y divide-border overflow-y-auto border border-border">
                  {groups.map((group) => (
                    <li key={group.key}>
                      <RelatedGroupButton
                        kind={group.type}
                        name={group.label}
                        summary={group.description}
                        pressed={selectedGroupKey === group.key}
                        disabled={groupSelectionPending}
                        onClick={() => onSelectGroup(group)}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
              <InlineError className="px-2.5 py-1.75">{groupError}</InlineError>
            </div>
          ) : null}
          <button
            type="button"
            aria-expanded={!collapsed}
            className="flex h-10 shrink-0 items-center gap-2 px-4 text-left text-sm outline-none hover:bg-panel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            onClick={() => setCollapsed((current) => !current)}
          >
            <span className="font-semibold text-foreground">
              검색 결과{" "}
              <span className="font-normal tabular-nums">
                {results.length}개
              </span>
            </span>
            <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground">
              결과가 있는 곳만 강조
            </span>
            <span className="flex shrink-0 items-center gap-1 text-foreground-subtle">
              {collapsed ? "펼치기" : "접기"}
              {collapsed ? (
                <ChevronDown aria-hidden="true" className="size-4" />
              ) : (
                <ChevronUp aria-hidden="true" className="size-4" />
              )}
            </span>
          </button>
          {collapsed ? null : (
            <OrchidGroupTable
              label="검색 결과"
              groups={loading ? [] : results}
              detail="PLACE"
              selectedIds={
                new Set(
                  currentSelectedOrchidGroupId == null
                    ? []
                    : [currentSelectedOrchidGroupId],
                )
              }
              scrollToId={currentSelectedOrchidGroupId}
              empty={loading ? "검색 중" : "검색 결과가 없습니다."}
              onSelect={onSelectResult}
            />
          )}
        </div>
      ) : null}
    </section>
  );
}
