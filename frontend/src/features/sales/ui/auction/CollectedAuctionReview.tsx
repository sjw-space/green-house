"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { requestApi } from "@/shared/api/client";
import type { components } from "@/shared/api/generated/openapi";
import { salesHref } from "@/shared/config/routes";
import { Button } from "@/shared/ui/primitives/button";
import {
  gradeLabel,
  label,
  memoLabel,
  numberLabel,
  statusLabels,
  statusStyles,
  type Result,
} from "./collectedAuctionDisplay";
import { salesQueryKeys } from "../../model/salesQueryKeys";

import {
  collectedAuctionReviewOptions,
  type CollectedAuctionReviewDetail as Review,
} from "./collectedAuctionReviewQueries";

type Correction = components["schemas"]["CorrectCollectedAuctionResult"];

const matchingReasonLabels: Record<
  NonNullable<Review["matchingReason"]>,
  string
> = {
  UNIQUE_SPLIT:
    "여러 출하 품목의 남은 수량을 합치면 결과 수량과 정확히 일치합니다.",
  COMMON_FEASIBLE_BATCH:
    "경매일 순으로 수량을 비교해 연결 가능한 출하 품목을 추천했습니다.",
  UNIQUE_FAILED_CANDIDATE:
    "경매일 당시 잔량과 품종·등급이 맞는 유찰 후보입니다.",
  NO_CANDIDATES: "경매 회차와 품종·등급 조건에 맞는 출하 품목이 없습니다.",
  INSUFFICIENT_QUANTITY:
    "후보 품목 한 건의 잔량으로 결과 전량을 연결하기 어렵습니다.",
  MULTIPLE_ALLOCATIONS:
    "가능한 배분이 여러 가지입니다. 연결할 출하 품목을 확인해주세요.",
  SEARCH_LIMIT: "한 번에 비교할 자료가 많아 수동 검토가 필요합니다.",
  HISTORICAL_REVIEW:
    "당시 잔량으로 찾은 출하 품목에 이후 경매 이력이 있습니다.",
  REVIEW_REQUIRED: "원문이나 정정값을 확인해주세요.",
};

const field =
  "h-8 w-full min-w-0 rounded-md border border-input bg-white px-2 text-sm";
const card = "min-w-0 rounded-md border border-border bg-white px-2.5 py-2";
const cardTitle = "text-xs font-bold text-[#344138]";
const MAX_CANDIDATE_ROWS = 3;
const link =
  "font-semibold text-accent-foreground underline-offset-4 hover:underline";
export function CollectedAuctionReview({
  row,
  onOpenMatching,
}: {
  row: Result;
  onOpenMatching: (trigger: HTMLButtonElement, preferredLotId?: number) => void;
}) {
  const resultId = row.resultId;
  const client = useQueryClient();
  const path = `/auction-results/${resultId}`;
  const reviewOptions = collectedAuctionReviewOptions(resultId);
  const review = useQuery(reviewOptions);

  function changed(value: Review) {
    client.setQueryData(reviewOptions.queryKey, value);
    void client.invalidateQueries({
      queryKey: salesQueryKeys.collectedResults.groups,
    });
    void client.invalidateQueries({
      queryKey: salesQueryKeys.collectedResults.rows,
    });
    void client.invalidateQueries({ queryKey: salesQueryKeys.auction.all });
    void client.invalidateQueries({ queryKey: salesQueryKeys.slips.all });
  }

  const correction = useMutation({
    mutationFn: (data: Correction) =>
      requestApi<Review>(`${path}/corrections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: changed,
  });
  return (
    <ReviewForm
      key={`${review.data?.observationId}/${review.data?.correctionId}/${review.data?.status}`}
      row={row}
      review={review.data}
      loading={resultId != null && review.isPending}
      error={review.error?.message ?? correction.error?.message}
      pending={correction.isPending}
      onCorrect={correction.mutate}
      onOpenMatching={onOpenMatching}
    />
  );
}

type LotRow = {
  lotId: number;
  quantity?: number;
};

function ReviewForm({
  row,
  review = {},
  loading,
  error,
  pending,
  onCorrect,
  onOpenMatching,
}: {
  row: Result;
  review?: Review;
  loading: boolean;
  error?: string;
  pending: boolean;
  onCorrect: (value: Correction) => void;
  onOpenMatching: (trigger: HTMLButtonElement, preferredLotId?: number) => void;
}) {
  const formId = useId();
  const [correcting, setCorrecting] = useState(false);
  const lotRows = review.candidates ?? [];
  const existing = review.allocations ?? [];
  const values = review.values;
  const recommended = review.suggested ?? [];
  const primaryLotId =
    existing[0]?.lotId ??
    recommended[0]?.lotId ??
    lotRows[0]?.lotId ??
    review.historicalLotId;
  const status = review.status === "CONFIRMED" ? "CONFIRMED" : row.status;
  const reading: Result = values ? { ...row, ...values } : row;
  const candidates = new Map(lotRows.map((lot) => [lot.lotId, lot]));
  const lotTable = (():
    | { title: string; quantityLabel: string; rows: LotRow[]; more: number }
    | undefined => {
    const allocated = (list: typeof existing) =>
      list.flatMap(({ lotId, quantity }) =>
        lotId == null ? [] : [{ lotId, quantity }],
      );
    if (existing.length)
      return {
        title: "연결된 품목",
        quantityLabel: "연결 수량",
        rows: allocated(existing),
        more: 0,
      };
    if (recommended.length)
      return {
        title: "추천 품목",
        quantityLabel: "추천 수량",
        rows: allocated(recommended),
        more: 0,
      };
    const available = lotRows.flatMap(({ lotId, availableQuantity }) =>
      lotId == null ? [] : [{ lotId, quantity: availableQuantity }],
    );
    if (available.length)
      return {
        title: "후보 품목",
        quantityLabel: "연결 가능",
        rows: available.slice(0, MAX_CANDIDATE_ROWS),
        more: Math.max(available.length - MAX_CANDIDATE_ROWS, 0),
      };
    if (review.historicalLotId != null)
      return {
        title: "이전 연결 품목",
        quantityLabel: "수량",
        rows: [{ lotId: review.historicalLotId }],
        more: 0,
      };
    return undefined;
  })();

  function submitCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const read = (key: string) => String(fields.get(key) ?? "").trim();
    const unitPrice = read("unitPrice");
    if (!review.observationId) return;
    onCorrect({
      observationId: review.observationId,
      reason: read("reason"),
      shipmentDate: read("shipmentDate") || undefined,
      itemName: read("itemName"),
      grade: read("grade"),
      // 품질은 결과지에 없는 항목이라 입력을 숨긴다(deprecated). 기존 값은 그대로 보낸다.
      quality: values?.quality,
      memo: read("memo"),
      quantity: Number(read("quantity")),
      unitPrice: unitPrice ? Number(unitPrice) : undefined,
      saleAmount: Number(read("saleAmount")),
    });
  }

  const source = review.source;
  return (
    <section
      className="shrink-0 border-t border-border bg-[#fbfcfa] px-3 pt-2 pb-3"
      aria-label="선택한 결과 행"
    >
      <header className="mb-2 flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-xs font-semibold text-muted-foreground">
          {correcting ? "판독값 정정" : "선택한 행"}
        </span>
        <h3 className="text-base font-bold">{label(row.auctionNumber)}</h3>
        {status && (
          <span className={`text-xs font-semibold ${statusStyles[status]}`}>
            {statusLabels[status]}
          </span>
        )}
        <span className="text-xs text-muted-foreground">
          {correcting && source
            ? `원래 판독: ${label(source.itemName)} ${source.grade ?? ""} · ${numberLabel(source.quantity, "분")} · ${numberLabel(source.saleAmount, "원")}`
            : `원본 ${row.pageNumber}쪽`}
        </span>
        <div className="ml-auto flex gap-1.5">
          {correcting ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => setCorrecting(false)}
              >
                취소
              </Button>
              <Button type="submit" size="sm" form={formId} disabled={pending}>
                정정 저장
              </Button>
            </>
          ) : (
            <>
              {review.correctable && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => setCorrecting(true)}
                >
                  판독값 정정
                </Button>
              )}
              {row.resultId != null && (
                <Button
                  type="button"
                  size="sm"
                  disabled={pending || loading}
                  onClick={(event) =>
                    onOpenMatching(event.currentTarget, primaryLotId)
                  }
                >
                  출하 품목 매칭
                </Button>
              )}
            </>
          )}
        </div>
      </header>
      {error && (
        <p role="alert" className="mb-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {correcting ? (
        <form
          id={formId}
          onSubmit={submitCorrection}
          aria-label={`${label(row.auctionNumber)} 판독값 정정`}
          className={`${card} grid grid-cols-2 gap-x-3 gap-y-2 @xl:grid-cols-4`}
        >
          <CorrectionField name="품목" wide>
            <input
              className={field}
              name="itemName"
              required
              maxLength={150}
              defaultValue={values?.itemName}
            />
          </CorrectionField>
          <CorrectionField name="등급">
            <input
              className={field}
              name="grade"
              maxLength={100}
              defaultValue={values?.grade}
            />
          </CorrectionField>
          <CorrectionField name="출하일">
            <input
              className={field}
              name="shipmentDate"
              type="date"
              defaultValue={values?.shipmentDate}
            />
          </CorrectionField>
          <CorrectionField name="수량">
            <input
              className={field}
              name="quantity"
              type="number"
              min={1}
              required
              defaultValue={values?.quantity}
            />
          </CorrectionField>
          <CorrectionField name="단가">
            <input
              className={field}
              name="unitPrice"
              type="number"
              min={0}
              defaultValue={values?.unitPrice}
            />
          </CorrectionField>
          <CorrectionField name="판매금액">
            <input
              className={field}
              name="saleAmount"
              type="number"
              min={0}
              required
              defaultValue={values?.saleAmount}
            />
          </CorrectionField>
          <CorrectionField name="메모">
            <input
              className={field}
              name="memo"
              maxLength={1000}
              defaultValue={values?.memo}
            />
          </CorrectionField>
          <CorrectionField name="정정 사유" full>
            <input className={field} name="reason" required maxLength={500} />
          </CorrectionField>
        </form>
      ) : (
        <div className="grid gap-2.5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <section className={card} aria-label="판독값">
            <h4 className={`${cardTitle} mb-1.5`}>판독값</h4>
            <dl className="grid grid-cols-3 gap-x-3 gap-y-2 text-[13px]">
              <ReadingItem name="품목" strong>
                {label(reading.itemName)}
              </ReadingItem>
              <ReadingItem name="등급">{gradeLabel(reading)}</ReadingItem>
              <ReadingItem name="수량">
                {numberLabel(reading.quantity, "분")}
              </ReadingItem>
              <ReadingItem name="단가">
                {numberLabel(reading.unitPrice)}
              </ReadingItem>
              <ReadingItem name="금액" strong>
                {numberLabel(reading.saleAmount, "원")}
              </ReadingItem>
              <ReadingItem name="메모">{memoLabel(reading)}</ReadingItem>
              {reading.shipmentDate && (
                <ReadingItem name="출하일">{reading.shipmentDate}</ReadingItem>
              )}
            </dl>
          </section>

          <section
            className={`${card} flex flex-col gap-1.5`}
            aria-label="출하 품목 연결 정보"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className={cardTitle}>출하 품목 연결</h4>
              <span
                className={`text-xs font-semibold ${
                  status === "CONFIRMED" || status === "CORRECTION_REQUIRED"
                    ? statusStyles[status]
                    : "text-amber-800"
                }`}
              >
                {status === "CONFIRMED" || status === "CORRECTION_REQUIRED"
                  ? statusLabels[status]
                  : "미연결"}
                {" · "}
                {numberLabel(values?.quantity ?? row.quantity, "분")}
              </span>
            </div>
            {lotTable && (
              <table className="w-full table-fixed border-collapse text-xs">
                <thead>
                  <tr className="bg-muted text-left text-muted-foreground">
                    <th
                      scope="col"
                      className="h-6 w-[32%] px-1.5 font-semibold"
                    >
                      {lotTable.title}
                    </th>
                    <th scope="col" className="w-[28%] px-1.5 font-semibold">
                      품종
                    </th>
                    <th scope="col" className="w-[20%] px-1.5 font-semibold">
                      출하일
                    </th>
                    <th
                      scope="col"
                      className="w-[20%] px-1.5 text-right font-semibold"
                    >
                      {lotTable.quantityLabel}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lotTable.rows.map(({ lotId, quantity }) => {
                    const lot = candidates.get(lotId);
                    return (
                      <tr key={lotId} className="border-b border-border-subtle">
                        <th scope="row" className="h-7 px-1.5 text-left">
                          <LotLink id={lotId} />
                        </th>
                        <td className="truncate px-1.5">
                          {lot?.varietyName ?? "–"}
                        </td>
                        <td className="px-1.5 tabular-nums">
                          {lot?.shipmentDate ?? "–"}
                        </td>
                        <td className="px-1.5 text-right tabular-nums">
                          {quantity == null ? "–" : numberLabel(quantity, "분")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {lotTable && lotTable.more > 0 && (
              <p className="text-xs text-muted-foreground">
                후보 {lotTable.more.toLocaleString("ko-KR")}건 더 있음 · 매칭
                화면에서 확인
              </p>
            )}
            {review.matchingReason && (
              <p className="rounded bg-muted px-2 py-1 text-xs text-[#344138]">
                {matchingReasonLabels[review.matchingReason]}
                {review.historicalLotId != null &&
                  review.historicalLotId !== primaryLotId && (
                    <>
                      {" "}
                      <LotLink id={review.historicalLotId} />
                    </>
                  )}
              </p>
            )}
            {loading && (
              <p role="status" className="text-xs text-muted-foreground">
                출하 품목 연결 정보를 불러오는 중입니다.
              </p>
            )}
            {review.correctable && !loading && !lotRows.length && (
              <p className="text-xs text-muted-foreground">
                연결할 출하 품목 후보가 없습니다.
              </p>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

function ReadingItem({
  name,
  strong = false,
  children,
}: {
  name: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{name}</dt>
      <dd className={`mt-0.5 break-words ${strong ? "font-bold" : ""}`}>
        {children}
      </dd>
    </div>
  );
}

function CorrectionField({
  name,
  wide = false,
  full = false,
  children,
}: {
  name: string;
  wide?: boolean;
  full?: boolean;
  children: ReactNode;
}) {
  return (
    <label
      className={`grid min-w-0 gap-1 text-xs font-semibold text-[#425047] ${
        full ? "col-span-full" : wide ? "col-span-2" : ""
      }`}
    >
      {name}
      {children}
    </label>
  );
}

function LotLink({ id }: { id: number }) {
  return (
    <Link className={link} href={salesHref("auction", { lotId: id }) as Route}>
      출하 품목 #{id}
    </Link>
  );
}
