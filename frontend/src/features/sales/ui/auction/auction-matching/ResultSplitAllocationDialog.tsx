import { useId, useState, type FormEvent } from "react";
import { Button } from "@/shared/ui/primitives/button";
import {
  DialogFrame,
  DialogTable,
  RowNo,
  RowNoHead,
} from "@/shared/ui/DialogFrame";
import { tableControlClassName } from "@/shared/ui/CardFields";
import { Input } from "@/shared/ui/primitives/input";
import type {
  CollectedAuctionConfirmation,
  CollectedAuctionReviewDetail,
} from "../collectedAuctionReviewQueries";
import { formatAmount } from "./matchingPaneStyles";

/**
 * 의도적으로 미연결 상태다. 분할 배분 UX를 재검토할 때까지 어디에서도 렌더링하지 않는다.
 * 진입 버튼과 연결 코드는 AuctionMatchingDialog의 분할 배분 TODO 주석에 보관한다.
 */
export function ResultSplitAllocationDialog({
  review,
  resultNumber,
  confirmable,
  pending,
  error,
  onClose,
  onRestoreFocus,
  onConfirm,
}: {
  review?: CollectedAuctionReviewDetail;
  resultNumber?: string;
  confirmable: boolean;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onRestoreFocus: () => void;
  onConfirm: (confirmation: CollectedAuctionConfirmation) => void;
}) {
  const formId = useId();
  const version = `${review?.observationId}/${review?.correctionId}`;
  const [draft, setDraft] = useState<{
    version: string;
    amounts: Record<number, string>;
  } | null>(null);
  const candidates = (review?.candidates ?? []).filter(
    (candidate): candidate is typeof candidate & { lotId: number } =>
      candidate.lotId != null,
  );
  const recommended = Object.fromEntries(
    (review?.suggested ?? []).flatMap(({ lotId, quantity }) =>
      lotId != null && quantity != null ? [[lotId, String(quantity)]] : [],
    ),
  );
  const requested = draft?.version === version ? draft.amounts : recommended;
  const allocations = candidates.flatMap(({ lotId }) => {
    const quantity = Number(requested[lotId] ?? 0);
    return quantity > 0 ? [{ lotId, quantity }] : [];
  });
  const allocated = allocations.reduce(
    (sum, allocation) => sum + allocation.quantity,
    0,
  );
  const quantity = review?.values?.quantity;
  const valid =
    confirmable &&
    review?.observationId != null &&
    allocations.length >= 2 &&
    allocated === quantity &&
    candidates.every(({ lotId, availableQuantity }) => {
      const quantity = Number(requested[lotId] ?? 0);
      return (
        Number.isInteger(quantity) &&
        quantity >= 0 &&
        quantity <= (availableQuantity ?? 0)
      );
    });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || pending) return;
    onConfirm({
      observationId: review.observationId,
      correctionId: review.correctionId,
      allocations,
    });
  }

  return (
    <DialogFrame
      title="여러 품목으로 나누기"
      context={`${resultNumber ? `${resultNumber} · ` : ""}경매 결과 ${formatAmount(quantity)}분`}
      form
      saving={pending}
      facts={[
        {
          label: "배분",
          value: `${formatAmount(allocated)} / ${formatAmount(quantity)}분`,
          tone: allocated === quantity ? "good" : "warning",
        },
      ]}
      error={
        error ??
        (confirmable
          ? null
          : "경매 결과나 후보가 변경되었습니다. 선택을 다시 확인해 주세요.")
      }
      actions={
        <Button form={formId} type="submit" disabled={!valid || pending}>
          {pending ? "연결 중…" : "배분 확정"}
        </Button>
      }
      returnFocus={onRestoreFocus}
      onClose={onClose}
    >
      <form id={formId} onSubmit={submit}>
        <DialogTable>
          <thead>
            <tr>
              <RowNoHead />
              <th>출하 품목</th>
              <th className="w-28 text-right">배분(분)</th>
            </tr>
          </thead>
          <tbody>
            {candidates.map(
              (
                {
                  lotId,
                  varietyName,
                  availableQuantity,
                  shipmentDate,
                  grade,
                  normalizedGrade,
                  auctionRound,
                  gradeMatches,
                },
                index,
              ) => (
                <tr key={lotId}>
                  <RowNo index={index} />
                  <td className="py-1.5">
                    <p className="font-medium">
                      출하 품목 #{lotId}
                      {varietyName && ` · ${varietyName}`}
                      {recommended[lotId] && " · 추천"}
                    </p>
                    <p className="text-meta text-muted-foreground">
                      {shipmentDate && `${shipmentDate} 출하 · `}연결 가능{" "}
                      {formatAmount(availableQuantity)}분
                      {grade && ` · 출하 규격 ${grade}`}
                      {normalizedGrade &&
                        normalizedGrade !== grade &&
                        ` · 비교용 ${normalizedGrade}`}
                      {auctionRound && ` · 출하 후 ${auctionRound}회차`}
                      {gradeMatches && " · 등급 일치"}
                    </p>
                  </td>
                  <td className={tableControlClassName}>
                    <Input
                      aria-label={`출하 품목 #${lotId} 배분 수량`}
                      type="number"
                      min={0}
                      max={availableQuantity}
                      value={requested[lotId] ?? ""}
                      disabled={pending}
                      onChange={(event) => {
                        const value = event.target.value;
                        setDraft((current) => ({
                          version,
                          amounts: {
                            ...(current?.version === version
                              ? current.amounts
                              : recommended),
                            [lotId]: value,
                          },
                        }));
                      }}
                    />
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </DialogTable>
      </form>
    </DialogFrame>
  );
}
