import { useRef, useState, type CSSProperties } from "react";
import type { AuctionResultFormPayload } from "../../../api/types";
import { cn } from "@/shared/lib/cn";
import { useListShare } from "@/shared/lib/useListShare";
import { SplitHandle } from "@/shared/ui/SplitHandle";
import { clampMatchingListsShare } from "../../../lib/photoShare";
import { AuctionResultDialog } from "../AuctionResultDialog";
import { AuctionResultPane } from "./AuctionResultPane";
import { MatchingActionBar } from "./MatchingActionBar";
import { MatchingConnectionLayer } from "./MatchingConnectionLayer";
import { MatchingPhotoPane, type PhotoSide } from "./MatchingPhotoPane";
import { ShipmentLotPane } from "./ShipmentLotPane";
import {
  shipmentKey,
  resultKey,
  type FocusedItem,
  type MatchingResult,
} from "./auctionMatchingQueries";
import type { DatedRow } from "../../../lib/auctionSheet";
import { useConnectionPositions } from "./useConnectionPositions";
import { useMatchingSession } from "./useMatchingSession";
import type { BoundaryTarget } from "./connectionGeometry";

export function MatchingWorkspace({
  marketId,
  initialDate,
  initialGroup,
  initialFocus,
  preferredShipment,
  maxSelections,
  photoShown,
  onSavingChange,
  onManualResult,
  loading,
}: {
  marketId: number;
  initialDate: string;
  initialGroup: string;
  initialFocus?: FocusedItem;
  preferredShipment?: { id: number; key: string };
  maxSelections: number;
  photoShown: boolean;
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
  // The photo follows the last choice: a lot shows its slip, a result row its sheet.
  const [photoSide, setPhotoSide] = useState<PhotoSide>(
    initialFocus?.type === "lot" ? "slip" : "sheet",
  );
  const [pressed, setPressed] = useState<DatedRow<MatchingResult>>();
  function showSheet(row: MatchingResult, date: string) {
    setPressed({ row, date });
    setPhotoSide("sheet");
  }
  const [savedShare, saveShare] = useListShare("auction-matching-photo");
  const [dragShare, setDragShare] = useState<number | null>(null);
  const share = dragShare ?? savedShare;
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
      <div
        className={cn(
          "relative grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]",
          photoShown
            ? share == null
              ? "grid-cols-[minmax(0,clamp(44rem,28.5vw_+_28rem,56rem))_minmax(14rem,1fr)]"
              : // The same least widths as `clampMatchingListsShare`, for a window narrower than it was dragged in.
                "grid-cols-[minmax(min(46rem,100%_-_14rem),var(--lists-share))_minmax(14rem,1fr)]"
            : "grid-cols-[minmax(0,1fr)]",
        )}
        style={
          {
            "--lists-share": share == null ? undefined : `${share}%`,
          } as CSSProperties
        }
      >
        <div
          className={cn(
            "grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)]",
            photoShown
              ? "mr-2 grid-cols-[minmax(0,6fr)_clamp(2rem,3vw,2.75rem)_minmax(0,7fr)] border-r border-border"
              : "grid-cols-[minmax(0,6fr)_5.25rem_minmax(0,7fr)]",
          )}
        >
          <ShipmentLotPane
            groups={session.shipmentGroups}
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
            onSelect={(id, key) => {
              session.selectLot(id, key);
              setPressed(undefined);
              setPhotoSide("slip");
            }}
          />
          <MatchingConnectionLayer
            layerRef={lines.svg}
            positions={lines.positions}
          />
          <AuctionResultPane
            groups={session.auctionGroups}
            selected={session.pickedIds}
            focusedResultId={focus?.type === "result" ? focus.id : undefined}
            links={links}
            viewport={resultViewport}
            navigation={resultWindow.navigation}
            onFocus={(row, date, key) => {
              setFocus({ type: "result", id: row.resultId!, key });
              showSheet(row, date);
            }}
            highlighted={session.highlightedResults}
            connected={session.connectedResults}
            boundaries={lines.boundaries.filter(
              ({ side }) => side === "result",
            )}
            onJump={jump}
            onScroll={() => {
              lines.onScroll();
              resultWindow.onScroll();
            }}
            register={lines.register}
            canSelect={session.canSelect}
            onToggle={(row, date, key) => {
              session.toggleResult(row, date, key);
              showSheet(row, date);
            }}
          />
        </div>
        {photoShown && (
          <>
            <MatchingPhotoPane
              session={session}
              side={photoSide}
              onSideChange={setPhotoSide}
              pressed={pressed}
              initialDate={initialDate}
            />
            <SplitHandle
              flush
              label="목록과 사진 너비 조절"
              clamp={clampMatchingListsShare}
              share={share}
              onResize={setDragShare}
              onCommit={(next) => {
                saveShare(next);
                setDragShare(null);
              }}
            />
          </>
        )}
      </div>
      <MatchingActionBar session={session} />
      {/* TODO: 직접 입력 방식을 정리한 뒤 매칭 하단의 진입 버튼을 복구한다.
        <button
          ref={directTrigger}
          type="button"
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
      */}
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
