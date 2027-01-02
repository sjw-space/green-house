import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { getAuctionLot } from "../../../api/salesApi";
import { matchingSelectionMessage } from "../../../lib/matchingSelectionMessage";
import { salesQueryKeys } from "../../../model/salesQueryKeys";
import {
  collectedAuctionReviewOptions,
  confirmCollectedAuctionResult,
  type CollectedAuctionConfirmation,
} from "../collectedAuctionReviewQueries";
import {
  confirmMatchingContext,
  matchingBatchOptions,
  matchingSelectionCheckOptions,
  shipmentKey,
  resultKey,
  type FocusedItem,
  type MatchingConnection,
  type MatchingResult,
} from "./auctionMatchingQueries";
import { formatAmount, type LotCandidateLabel } from "./matchingPaneStyles";
import { useMatchingBatches } from "./useMatchingBatches";

const emptyConnections: MatchingConnection[] = [];

type DatedFocus = FocusedItem & { key: string };
export type PickedResult = { row: MatchingResult; date: string; key: string };

export type MatchingSessionOptions = {
  marketId: number;
  initialDate: string;
  initialGroup: string;
  /** What the window was opened from; none after switching to another auction house. */
  initialFocus?: FocusedItem;
  preferredShipment?: { id: number; key: string };
  maxSelections: number;
  onSavingChange: (saving: boolean) => void;
  /** Called after a confirmation is saved and the matching data is refreshed. */
  onConfirmed?: () => void;
};

/**
 * Selection, batch windows, validation and confirmation of the matching workspace.
 * Shared by the desktop panes and the phone steps so both confirm through the same rules.
 */
export function useMatchingSession({
  marketId,
  initialDate,
  initialGroup,
  initialFocus,
  preferredShipment,
  maxSelections,
  onSavingChange,
  onConfirmed,
}: MatchingSessionOptions) {
  const client = useQueryClient();
  const initialKey = `${initialDate}/${initialGroup}`;
  const [focus, setFocus] = useState<DatedFocus | undefined>(
    initialFocus && { ...initialFocus, key: initialKey },
  );
  const [target, setTarget] = useState<{ id: number; key: string } | null>(
    initialFocus?.type === "lot"
      ? { id: initialFocus.id, key: initialKey }
      : null,
  );
  const lotId = target?.id ?? null;
  const [initialResultId, setInitialResultId] = useState(
    initialFocus?.type === "result" ? initialFocus.id : undefined,
  );
  const [picked, setPicked] = useState(() => new Map<number, PickedResult>());
  const [notice, setNotice] = useState("");
  // 이번 버전은 직접 입력 진입을 막아 두었으므로(하단 manualAction TODO) directId는 항상 null이다.
  const [directId, setDirectId] = useState<number | null>(null);
  const lotViewport = useRef<HTMLDivElement>(null);
  const resultViewport = useRef<HTMLDivElement>(null);
  const shipmentWindow = useMatchingBatches(
    "lot",
    marketId,
    initialFocus?.type === "lot"
      ? initialKey
      : (preferredShipment?.key ?? `${initialDate}/`),
    lotViewport,
    initialFocus?.type === "lot"
      ? { id: initialFocus.id }
      : preferredShipment
        ? { id: preferredShipment.id }
        : { groupAnchor: `${initialDate}/` },
  );
  const resultWindow = useMatchingBatches(
    "result",
    marketId,
    initialFocus?.type === "result" ? initialKey : `${initialDate}/`,
    resultViewport,
    initialFocus?.type === "result"
      ? { id: initialFocus.id }
      : { groupAnchor: `${initialDate}/` },
  );
  const focusInWindow =
    !focus ||
    (focus.type === "lot"
      ? shipmentWindow
      : resultWindow
    ).cachedGroupKeys.includes(focus.key);
  const focusBatch = useQuery({
    ...matchingBatchOptions(
      focus?.type ?? "lot",
      marketId,
      focus?.key ?? initialKey,
    ),
    enabled: !focusInWindow,
  });
  const cachedShipmentGroups =
    shipmentWindow.pages?.flatMap(
      ({ shipmentGroups }) => shipmentGroups ?? [],
    ) ?? [];
  const shipmentKeys = new Set(shipmentWindow.groupKeys);
  const auctionKeys = new Set(resultWindow.groupKeys);
  const shipmentGroups = cachedShipmentGroups.filter(
    ({ shipmentDate, shipmentId }) =>
      shipmentKeys.has(shipmentKey(shipmentDate ?? "", shipmentId ?? 0)),
  );
  const cachedAuctionGroups =
    resultWindow.pages?.flatMap(({ auctionGroups }) => auctionGroups ?? []) ??
    [];
  const auctionGroups = cachedAuctionGroups.filter(({ auctionDate }) =>
    auctionKeys.has(resultKey(auctionDate ?? "")),
  );
  if (initialResultId != null) {
    const initialGroup = cachedAuctionGroups.find(({ results }) =>
      results?.some(({ resultId }) => resultId === initialResultId),
    );
    const row = initialGroup?.results?.find(
      ({ resultId }) => resultId === initialResultId,
    );
    const date = initialGroup?.auctionDate;
    if (row && date) {
      setInitialResultId(undefined);
      if (row.selectable)
        setPicked(
          new Map(picked).set(initialResultId, {
            row,
            date,
            key: resultKey(date),
          }),
        );
    }
  }
  const targetInWindow = cachedShipmentGroups.some(({ lots }) =>
    lots?.some((lot) => lot.lotId === lotId),
  );
  const targetBatch = useQuery({
    ...matchingBatchOptions("lot", marketId, target?.key ?? initialKey),
    enabled: target !== null && !targetInWindow,
  });
  const currentShipment = (
    targetInWindow ? cachedShipmentGroups : targetBatch.data?.shipmentGroups
  )?.find(({ lots }) => lots?.some((lot) => lot.lotId === lotId));
  const currentLot = currentShipment?.lots?.find((lot) => lot.lotId === lotId);
  const results = [...picked.values()];
  const quantity = results.reduce(
    (total, { row }) => total + (row.quantity ?? 0),
    0,
  );
  const amount = results.reduce(
    (total, { row }) => total + (row.saleAmount ?? 0),
    0,
  );
  const single = results.length === 1 ? results[0].row : undefined;
  const resultId = single?.resultId;
  const reviewOptions = collectedAuctionReviewOptions(resultId);
  const resultReview = useQuery(reviewOptions);
  const review = resultReview.data;
  const reviewMatches =
    review?.observationId != null &&
    review.observationId === single?.observationId &&
    (review.correctionId ?? null) === (single?.correctionId ?? null);
  const candidates = new Map<number, LotCandidateLabel>();
  for (const { lotId } of review?.candidates ?? []) {
    if (lotId != null) candidates.set(lotId, "후보");
  }
  for (const { lotId } of review?.suggested ?? []) {
    if (lotId != null && candidates.has(lotId)) candidates.set(lotId, "추천");
  }
  const candidate =
    reviewMatches && review?.confirmable
      ? review.candidates?.find((entry) => entry.lotId === lotId)
      : undefined;
  const { connections, links, byLot } = useMemo(() => {
    const edges = new Map<string, MatchingConnection>();
    for (const week of [
      ...(shipmentWindow.pages ?? []),
      ...(resultWindow.pages ?? []),
      focusBatch.data,
    ]) {
      for (const edge of week?.connections ?? emptyConnections)
        edges.set(`${edge.lotId}/${edge.resultId}`, edge);
    }
    const byResult = new Map<number, MatchingConnection[]>();
    const byLot = new Map<number, MatchingConnection[]>();
    for (const edge of edges.values()) {
      if (edge.lotId == null || edge.resultId == null) continue;
      byResult.set(edge.resultId, [
        ...(byResult.get(edge.resultId) ?? []),
        edge,
      ]);
      byLot.set(edge.lotId, [...(byLot.get(edge.lotId) ?? []), edge]);
    }
    return { connections: [...edges.values()], links: byResult, byLot };
  }, [shipmentWindow.pages, resultWindow.pages, focusBatch.data]);
  const pickedIds = useMemo(() => new Set(picked.keys()), [picked]);
  const focusedEdges =
    focus && (focus.type === "lot" ? byLot : links).get(focus.id);
  const connectedLots = new Set(
    focusedEdges?.flatMap(({ lotId }) => (lotId == null ? [] : [lotId])),
  );
  const connectedResults = new Set(
    focusedEdges?.flatMap(({ resultId }) =>
      resultId == null ? [] : [resultId],
    ),
  );
  const highlightedLots = new Set(
    focus?.type === "lot" ? [focus.id] : connectedLots,
  );
  if (
    focus?.type === "result" &&
    focus.id === initialFocus?.id &&
    preferredShipment
  )
    highlightedLots.add(preferredShipment.id);
  const highlightedResults = new Set(
    focus?.type === "result" ? [focus.id] : connectedResults,
  );

  const lotDetailId = directId ?? lotId;
  const lotDetail = useQuery({
    queryKey: salesQueryKeys.auction.lot(lotDetailId ?? 0),
    queryFn: ({ signal }) => getAuctionLot(lotDetailId!, signal),
    enabled: lotDetailId != null,
  });

  async function refreshMatching() {
    await Promise.all([
      client.invalidateQueries({ queryKey: salesQueryKeys.auction.all }),
      client.invalidateQueries({ queryKey: salesQueryKeys.slips.all }),
      ...[
        salesQueryKeys.collectedResults.groups,
        salesQueryKeys.collectedResults.rows,
        salesQueryKeys.collectedResults.reviews,
        salesQueryKeys.collectedResults.matchPreview,
      ].map((queryKey) => client.invalidateQueries({ queryKey })),
    ]);
  }

  const resultConfirmation = useMutation({
    mutationFn: ({
      id,
      confirmation,
    }: {
      id: number;
      confirmation: CollectedAuctionConfirmation;
    }) => confirmCollectedAuctionResult(id, confirmation),
    onMutate: () => {
      setNotice("");
      onSavingChange(true);
    },
    onSuccess: async (confirmed, { id, confirmation }) => {
      client.setQueryData(
        collectedAuctionReviewOptions(id).queryKey,
        confirmed,
      );
      setPicked(new Map());
      setNotice(
        confirmation.allocations.length === 1
          ? `#${confirmation.allocations[0].lotId} · 1건 연결 완료`
          : `${confirmation.allocations.length}개 품목 · ${formatAmount(confirmed.values?.quantity)}분 배분 완료`,
      );
      await refreshMatching();
      onConfirmed?.();
    },
    onError: () => {
      void resultReview.refetch();
      void client.invalidateQueries({ queryKey: salesQueryKeys.auction.all });
    },
    onSettled: () => onSavingChange(false),
  });
  const mutation = useMutation({
    mutationFn: () =>
      confirmMatchingContext({
        lotId: lotId!,
        results: results.map(({ row }) => ({
          resultId: row.resultId,
          observationId: row.observationId,
          correctionId: row.correctionId,
        })),
      }),
    onMutate: () => {
      setNotice("");
      onSavingChange(true);
    },
    onSuccess: async (receipt) => {
      setPicked(new Map());
      setNotice(`#${lotId} · ${receipt.confirmedCount ?? 0}건 연결 완료`);
      await refreshMatching();
      onConfirmed?.();
    },
    onError: () => {
      void client.invalidateQueries({
        queryKey: salesQueryKeys.auction.all,
      });
    },
    onSettled: () => onSavingChange(false),
  });

  const selectionCheck = useQuery(
    matchingSelectionCheckOptions(
      lotId,
      results.flatMap(({ row }) =>
        row.resultId == null ? [] : [row.resultId],
      ),
    ),
  );
  const reviewStale = !!review && !reviewMatches;
  const valid =
    !(resultId != null && resultReview.isPending) &&
    !reviewStale &&
    (candidate
      ? quantity > 0 && quantity <= (candidate.availableQuantity ?? 0)
      : selectionCheck.data?.confirmable === true);
  const pending = mutation.isPending || resultConfirmation.isPending;
  const directBusy = directId !== null && !lotDetail.isError;
  const selectionError = reviewStale
    ? "결과 변경됨 · 다시 선택하세요"
    : candidate
      ? undefined
      : selectionCheck.error?.message;
  const selectionNotice = (() => {
    if (
      valid ||
      reviewStale ||
      !currentLot ||
      picked.size === 0 ||
      (resultId != null && resultReview.isPending)
    )
      return;
    if (candidate) {
      const available = candidate.availableQuantity ?? 0;
      return quantity > available
        ? `연결 가능 수량 ${formatAmount(quantity - available)}분 초과`
        : undefined;
    }
    return matchingSelectionMessage(selectionCheck.data);
  })();

  // Only too many, and nothing else against it.
  const issues = selectionCheck.data?.issues ?? [];
  const quantityExceeded =
    selectionNotice != null &&
    (candidate != null ||
      (issues.length === 1 && issues[0].reason === "QUANTITY_EXCEEDED"));

  function confirmSelection() {
    if (!valid || pending || directBusy) return;
    setDirectId(null);
    if (candidate && resultId != null && lotId != null && single) {
      resultConfirmation.mutate({
        id: resultId,
        confirmation: {
          observationId: single.observationId,
          correctionId: single.correctionId,
          allocations: [{ lotId, quantity }],
        },
      });
    } else {
      mutation.mutate();
    }
  }

  function selectLot(next: number, key: string) {
    setFocus({ type: "lot", id: next, key });
    if (next === lotId) return;
    resultConfirmation.reset();
    mutation.reset();
    setNotice("");
    setDirectId(null);
    setTarget({ id: next, key });
  }

  function toggleResult(row: MatchingResult, date: string, key: string) {
    const id = row.resultId;
    if (id == null) return;
    resultConfirmation.reset();
    mutation.reset();
    setNotice("");
    setPicked((current) => {
      const next = new Map(current);
      if (!next.delete(id)) next.set(id, { row, date, key });
      return next;
    });
  }

  function canSelect(row: MatchingResult) {
    return (
      !pending &&
      !directBusy &&
      row.resultId != null &&
      (picked.has(row.resultId) ||
        (picked.size < maxSelections && row.selectable === true))
    );
  }

  const error =
    resultConfirmation.error?.message ??
    mutation.error?.message ??
    (directId !== null ? lotDetail.error?.message : undefined) ??
    selectionError;
  const message =
    notice ||
    selectionNotice ||
    (picked.size === maxSelections
      ? `최대 ${picked.size}건 선택 가능`
      : undefined);

  return {
    focus,
    setFocus,
    target,
    lotId,
    picked,
    setPicked,
    pickedIds,
    results,
    quantity,
    amount,
    single,
    candidates,
    connections,
    links,
    byLot,
    connectedLots,
    connectedResults,
    highlightedLots,
    highlightedResults,
    currentLot,
    currentShipment,
    lotDetail,
    shipmentWindow,
    resultWindow,
    shipmentGroups,
    auctionGroups,
    lotViewport,
    resultViewport,
    directId,
    setDirectId,
    setNotice,
    pending,
    directBusy,
    valid,
    error,
    notice: message,
    completed: notice !== "",
    quantityExceeded,
    confirmSelection,
    selectLot,
    toggleResult,
    canSelect,
  };
}
