import { useRef } from "react";
import type { AuctionResultFormPayload } from "../../../api/types";
import { AuctionResultDialog } from "../AuctionResultDialog";
import { AuctionResultPane } from "./AuctionResultPane";
import { MatchingActionBar } from "./MatchingActionBar";
import { MatchingConnectionLayer } from "./MatchingConnectionLayer";
import { ShipmentLotPane } from "./ShipmentLotPane";
import {
  shipmentKey,
  resultKey,
  type FocusedItem,
} from "./auctionMatchingQueries";
import { useConnectionPositions } from "./useConnectionPositions";
import { useMatchingSession } from "./useMatchingSession";
import type { BoundaryTarget } from "./connectionGeometry";

export function MatchingWorkspace({
  marketId,
  market,
  initialDate,
  initialGroup,
  initialFocus,
  preferredShipment,
  maxSelections,
  onSavingChange,
  onManualResult,
  loading,
}: {
  marketId: number;
  market: string;
  initialDate: string;
  initialGroup: string;
  initialFocus: FocusedItem;
  preferredShipment?: { id: number; key: string };
  maxSelections: number;
  onSavingChange: (saving: boolean) => void;
  onManualResult: (
    lotId: number,
    data: AuctionResultFormPayload,
  ) => Promise<void>;
  loading: boolean;
}) {
  const session = useMatchingSession({
    marketId,
    initialDate,
    initialGroup,
    initialFocus,
    preferredShipment,
    maxSelections,
    onSavingChange,
  });
  const {
    focus,
    setFocus,
    target,
    lotId,
    picked,
    setPicked,
    connections,
    links,
    byLot,
    shipmentWindow,
    resultWindow,
    lotViewport,
    resultViewport,
    directId,
    setDirectId,
    setNotice,
    pending,
    directBusy,
  } = session;
  const directTrigger = useRef<HTMLButtonElement>(null);
  const lines = useConnectionPositions(connections, target, picked, focus, {
    lot: {
      viewport: lotViewport,
      from: shipmentWindow.groupKeys[0],
      to: shipmentWindow.groupKeys.at(-1),
    },
    result: {
      viewport: resultViewport,
      from: resultWindow.groupKeys[0],
      to: resultWindow.groupKeys.at(-1),
    },
  });

  function jump(boundary: BoundaryTarget) {
    if (boundary.source === "selection") {
      if (boundary.side === "lot" && target?.id === boundary.targetId) {
        shipmentWindow.jump(target.key, target.id);
      } else if (boundary.side === "result") {
        const result = picked.get(boundary.targetId);
        if (result) resultWindow.jump(result.key, boundary.targetId);
      }
      return;
    }
    const edge = (boundary.side === "lot" ? byLot : links).get(
      boundary.targetId,
    )?.[0];
    if (!edge) return;
    if (boundary.side === "lot" && edge.shipmentDate && edge.shipmentId != null)
      shipmentWindow.jump(
        shipmentKey(edge.shipmentDate, edge.shipmentId),
        boundary.targetId,
      );
    if (boundary.side === "result" && edge.auctionDate)
      resultWindow.jump(resultKey(edge.auctionDate), boundary.targetId);
  }

  return (
    <>
      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_clamp(28px,8vw,100px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] max-[720px]:grid-cols-1 max-[720px]:grid-rows-2 max-[720px]:gap-2">
        <ShipmentLotPane
          groups={session.shipmentGroups}
          market={market}
          selectedId={lotId}
          viewport={lotViewport}
          navigation={shipmentWindow.navigation}
          highlighted={session.highlightedLots}
          connected={session.connectedLots}
          boundaries={lines.boundaries.filter(({ side }) => side === "lot")}
          onJump={jump}
          onScroll={() => {
            lines.onScroll();
            shipmentWindow.onScroll();
          }}
          register={lines.register}
          pending={pending || directBusy}
          candidates={session.candidates}
          onSelect={session.selectLot}
        />
        <MatchingConnectionLayer
          layerRef={lines.svg}
          positions={lines.positions}
        />
        <AuctionResultPane
          groups={session.auctionGroups}
          market={market}
          selected={session.pickedIds}
          focusedResultId={focus.type === "result" ? focus.id : undefined}
          links={links}
          viewport={resultViewport}
          navigation={resultWindow.navigation}
          onFocus={(id, key) => setFocus({ type: "result", id, key })}
          highlighted={session.highlightedResults}
          connected={session.connectedResults}
          boundaries={lines.boundaries.filter(({ side }) => side === "result")}
          onJump={jump}
          onScroll={() => {
            lines.onScroll();
            resultWindow.onScroll();
          }}
          register={lines.register}
          canSelect={session.canSelect}
          onToggle={session.toggleResult}
        />
      </div>
      <MatchingActionBar
        lot={session.currentLot}
        lotDetail={session.lotDetail.data}
        historyUnavailable={session.lotDetail.isError}
        resultNumber={session.single?.auctionNumber}
        count={picked.size}
        quantity={session.quantity}
        amount={session.amount}
        pending={pending}
        valid={session.valid}
        directPending={directBusy}
        error={session.error}
        notice={session.notice}
        manualAction={
          /* TODO: 직접 입력 방식을 정리한 뒤 매칭 하단의 진입 버튼을 복구한다.
          <button
            ref={directTrigger}
            type="button"
            className={toolButton}
            disabled={!currentLot || pending || directBusy}
            onClick={() => {
              resultConfirmation.reset();
              mutation.reset();
              setDirectId(lotId);
              void lotDetail.refetch({ cancelRefetch: false });
            }}
          >
            {directId !== null && lotDetail.isPending
              ? "출하 품목 조회 중…"
              : "직접 입력"}
          </button>
          */
          null
        }
        onConfirm={session.confirmSelection}
      />
      {/* TODO: 분할 배분 UX를 재검토한 뒤 출하 품목 요약의 진입 버튼과 다이얼로그를 연결한다.
        <button type="button" onClick={() => setSplitOpen(true)}>
          여러 품목으로 나누기
        </button>
        {splitOpen && resultId != null && (
          <ResultSplitAllocationDialog
            review={review}
            resultNumber={single?.auctionNumber}
            confirmable={reviewMatches && review?.confirmable === true && candidates.size > 1}
            pending={resultConfirmation.isPending}
            error={resultConfirmation.error?.message}
            onClose={() => setSplitOpen(false)}
            onRestoreFocus={() => resultViewport.current?.focus()}
            onConfirm={(confirmation) => resultConfirmation.mutate({ id: resultId, confirmation })}
          />
        )}
      */}
      {directId !== null && session.lotDetail.data && (
        <AuctionResultDialog
          lot={session.lotDetail.data}
          loading={loading}
          onClose={() => setDirectId(null)}
          onRestoreFocus={() => directTrigger.current?.focus()}
          onSubmit={async (payload) => {
            await onManualResult(directId, payload);
            setPicked(new Map());
            setNotice(`#${directId} · 직접 입력 완료`);
          }}
        />
      )}
    </>
  );
}
