"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { FilterResetButton } from "@/shared/ui/FilterControls";
import { hasFilterConditions } from "@/shared/ui/listFilterBadges";
import { useSearchParams } from "next/navigation";
import { TabError, TabLayout, TabSplit, TabStack } from "@/shared/ui/TabLayout";
import { readAuctionRouteState } from "../lib/salesRouteParams";
import type { AuctionTimelineRow } from "./auction/useAuctionLotPapers";
import { useAuctionTracking } from "../model/useAuctionTracking";
import { AuctionFilters } from "./auction/AuctionFilters";
import { AuctionLotDetail } from "./auction/AuctionLotDetail";
import { AuctionLotList } from "./auction/AuctionLotList";
import { AuctionLotPaper, useAuctionLotPaper } from "./auction/AuctionLotPaper";

export function SalesAuctionPage({ actions }: { actions?: ReactNode }) {
  const routeState = readAuctionRouteState(useSearchParams());
  const tracking = useAuctionTracking({ routeState });
  const selectedLot = tracking.selectedLot;
  // The timeline row whose photo is open, shown only while its lot is the selected one.
  const [opened, setOpened] = useState<{
    lotId: number;
    row: AuctionTimelineRow;
  } | null>(null);
  const openedRow = useRef<HTMLButtonElement>(null);
  const openRow = opened?.lotId === selectedLot?.id ? opened?.row : undefined;
  const paper = useAuctionLotPaper(selectedLot, openRow ?? null);

  const toolbar = (columnSettings: ReactNode) => (
    <AuctionFilters
      filters={tracking.filters}
      appliedFilters={routeState.filters}
      columnSettings={columnSettings}
      onRemove={tracking.removeFilters}
      onResetFilters={tracking.resetPopupFilters}
      loading={tracking.loading}
      summary={tracking.summary}
      onChange={tracking.updateFilter}
      onSearch={tracking.search}
      onReset={tracking.resetFilters}
    />
  );

  return (
    <main className="h-full min-h-0">
      <TabLayout>
        <TabStack>
          <TabError message={tracking.error} />
          <TabSplit
            columns="lg:grid-cols-[minmax(0,1.15fr)_minmax(420px,0.85fr)]"
            gap="gap-3"
            mobileDetail
            resizeKey="sales.auction"
          >
            {/* The photo lies over the list, which stays mounted to keep its scroll. */}
            <div className="max-lg:contents lg:relative lg:grid lg:min-h-0 lg:min-w-0">
              <div
                inert={paper != null}
                className={cn(
                  "max-lg:contents lg:grid lg:min-h-0 lg:min-w-0",
                  paper && "lg:invisible",
                )}
              >
                <AuctionLotList
                  hasAppliedFilters={hasFilterConditions(routeState.filters)}
                  toolbar={toolbar}
                  emptyAction={
                    tracking.hasEmptyResult && !tracking.error ? (
                      <FilterResetButton
                        className="lg:mt-0"
                        label="전체 초기화"
                        onClick={tracking.resetFilters}
                      />
                    ) : undefined
                  }
                  actions={actions}
                  lots={tracking.lots}
                  loading={tracking.listLoading}
                  page={tracking.page}
                  pageSize={tracking.pageSize}
                  totalElements={tracking.totalElements}
                  totalPages={tracking.totalPages}
                  selectedId={selectedLot?.id ?? null}
                  onSelect={tracking.selectFromList}
                  onPageChange={tracking.setPage}
                  onPageSizeChange={tracking.setPageSize}
                />
              </div>
              {paper && (
                <AuctionLotPaper
                  shown={paper}
                  onClose={() => setOpened(null)}
                  onRestoreFocus={() => openedRow.current?.focus()}
                />
              )}
            </div>
            <AuctionLotDetail
              key={selectedLot?.id ?? "empty"}
              lot={selectedLot}
              openRow={paper ? openRow : undefined}
              onOpenRow={(row, button) => {
                openedRow.current = button;
                setOpened(
                  selectedLot && row !== openRow
                    ? { lotId: selectedLot.id, row }
                    : null,
                );
              }}
              loading={tracking.loading}
              onAddResult={tracking.addResult}
              arrivalPage={routeState.arrivalPage}
              onAdjust={tracking.adjustQuantity}
            />
          </TabSplit>
        </TabStack>
      </TabLayout>
    </main>
  );
}
