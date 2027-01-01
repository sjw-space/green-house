"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { requestApi } from "@/shared/api/client";
import type { components } from "@/shared/api/generated/openapi";
import { salesHref } from "@/shared/config/routes";
import { MOBILE_DETAIL_LINK } from "@/shared/lib/mobileDetailLink";
import { Button } from "@/shared/ui/primitives/button";
import { useEditBack } from "@/shared/ui/useEditBack";
import { rowChangeText } from "../../lib/collectedRows";
import {
  label,
  numberLabel,
  statusLabels,
  statusStyles,
  type Result,
} from "./collectedAuctionDisplay";
import {
  collectedAuctionReviewOptions,
  primaryReviewLotId,
  restoreCollectedAuctionResult,
  type CollectedAuctionReviewDetail as Review,
} from "./collectedAuctionReviewQueries";
import type { OpenConnectionTask } from "./CollectedAuctionConnectionDialog";
import { useCollectedReviewSync } from "./useCollectedReviewSync";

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

// Phones show this inside a bottom sheet: 16px inputs keep iOS from zooming in on focus.
const field =
  "h-8 w-full min-w-0 rounded-sm border border-input bg-white px-2 text-sm max-lg:h-11 max-lg:text-base";
const phoneButton = "max-lg:h-11 max-lg:flex-1 max-lg:text-sm";
const card =
  "min-w-0 rounded-md border border-border bg-white px-2.5 py-2 lg:rounded-none lg:border-0 lg:p-0";
const cardTitle =
  "text-xs font-bold text-foreground-subtle lg:text-meta lg:font-normal lg:text-muted-foreground";
const MAX_CANDIDATE_ROWS = 3;
const link =
  "font-semibold text-accent-foreground underline-offset-4 hover:underline";
export function CollectedAuctionReview({
  row,
  onOpenMatching,
  onChangeConnection,
}: {
  row: Result;
  onOpenMatching: (trigger: HTMLButtonElement, preferredLotId?: number) => void;
  onChangeConnection: OpenConnectionTask;
}) {
  const resultId = row.resultId;
  const sync = useCollectedReviewSync();
  const path = `/auction-results/${resultId}`;
  const review = useQuery(collectedAuctionReviewOptions(resultId));
  const restoring = useMutation({
    mutationFn: restoreCollectedAuctionResult,
    onSuccess: (value) => sync(resultId, value),
    // 다른 사람이 먼저 되돌렸으면 지금 상태를 다시 읽는다.
    onError: () => sync(resultId),
  });

  const correction = useMutation({
    mutationFn: (data: Correction) =>
      requestApi<Review>(`${path}/corrections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: (value) => sync(resultId, value),
  });
  return (
    <ReviewForm
      key={`${review.data?.observationId}/${review.data?.correctionId}/${review.data?.status}`}
      row={row}
      review={review.data}
      loading={resultId != null && review.isPending}
      error={
        review.error?.message ??
        correction.error?.message ??
        restoring.error?.message
      }
      pending={correction.isPending || restoring.isPending}
      onRestore={() => resultId != null && restoring.mutate(resultId)}
      onCorrect={correction.mutate}
      onOpenMatching={onOpenMatching}
      onChangeConnection={onChangeConnection}
    />
  );
}

type LotRow = {
  lotId: number;
  /** 연결·추천 배분 수량. 후보 목록에는 없다. */
  quantity?: number;
};

type ReadingNote = { name: string; value: string; warning?: boolean };

const automaticReviewLabels: Record<
  NonNullable<Review["automaticReviewReasons"]>[number],
  string
> = {
  WEAK_VARIETY_AND_GRADE: "품종·등급 근거 약함",
  MEMO_CONFLICTS_WITH_PRINTED_VARIETY: "메모와 인쇄 품종 불일치",
  INHERITED_MEMO: "앞 행 메모 상속",
  MULTIPLE_LOTS: "여러 출하 품목에 나눠 연결",
  HISTORICAL_ALLOCATION: "이후 경매 이력 있는 품목",
  EARLIER_RESULT_REQUIRES_REVIEW: "앞선 경매 결과 검토 필요",
};

const readingFieldLabels: Record<string, string> = {
  auctionNumber: "경매번호",
  itemName: "품목",
  grade: "등급",
  quantity: "수량",
  unitPrice: "단가",
  saleAmount: "금액",
  memo: "메모",
  shipmentDate: "출하일",
};

/** 결과 행 표에 없는 판독 정보만 고른다. 값이 없으면 항목을 만들지 않는다. */
function readingNotes(row: Result, review: Review): ReadingNote[] {
  const notes: ReadingNote[] = [];
  const values = review.values;
  const comparison = review.comparison;
  const compared = [comparison?.name, comparison?.normalizedGrade]
    .filter(Boolean)
    .join(" · ");
  if (compared)
    notes.push({
      name: "매칭 비교값",
      value: comparison?.conflictingGrade
        ? `${compared} (등급 충돌)`
        : compared,
      warning: comparison?.conflictingGrade,
    });
  const reasons = (review.automaticReviewReasons ?? []).map(
    (reason) => automaticReviewLabels[reason],
  );
  if (reasons.length)
    notes.push({ name: "검토 사유", value: reasons.join(", "), warning: true });
  const unreadable = (values?.reviewFields ?? row.reviewFields ?? []).flatMap(
    (key) => (readingFieldLabels[key] ? [readingFieldLabels[key]] : []),
  );
  if (unreadable.length)
    notes.push({
      name: "판독 불가",
      value: unreadable.join(", "),
      warning: true,
    });
  if (review.correctionId != null) {
    const source = review.source;
    const original = source
      ? `원래 ${label(source.itemName)} ${source.grade ?? ""} · ${numberLabel(source.quantity, "분")} · ${numberLabel(source.saleAmount, "원")}`
      : "";
    notes.push({
      name: "정정 내역",
      value: [review.correctionReason, original].filter(Boolean).join(" · "),
    });
  }
  if (review.addition)
    notes.push({ name: "직접 추가", value: rowChangeText(review.addition) });
  if (review.autoMatchExclusion)
    notes.push({
      name: "자동 매칭 제외",
      value: `연결 취소 · ${label(review.autoMatchExclusion.reason)}`,
      warning: true,
    });
  if (values?.shipmentDate)
    notes.push({ name: "결과지 출하일", value: values.shipmentDate });
  return notes;
}

function ReviewForm({
  row,
  review = {},
  loading,
  error,
  pending,
  onCorrect,
  onRestore,
  onOpenMatching,
  onChangeConnection,
}: {
  row: Result;
  review?: Review;
  loading: boolean;
  error?: string;
  pending: boolean;
  onCorrect: (value: Correction) => void;
  onRestore: () => void;
  onOpenMatching: (trigger: HTMLButtonElement, preferredLotId?: number) => void;
  onChangeConnection: OpenConnectionTask;
}) {
  const formId = useId();
  const [correcting, setCorrecting] = useState(false);
  const [corrected, setCorrected] = useState(false);
  useEditBack({
    editing: correcting,
    changed: corrected,
    saving: pending,
    onDiscard: () => setCorrecting(false),
  });
  const lotRows = review.candidates ?? [];
  const existing = review.allocations ?? [];
  const values = review.values;
  const recommended = review.suggested ?? [];
  const primaryLotId = primaryReviewLotId(review);
  const status = review.status === "CONFIRMED" ? "CONFIRMED" : row.status;
  const excluded = review.exclusion != null || row.status === "EXCLUDED";
  const notes = readingNotes(row, review);
  const connection = review.connection;
  const lots = new Map<
    number | undefined,
    Partial<components["schemas"]["CollectedAuctionCandidate"]>
  >([...lotRows, ...(connection?.lots ?? [])].map((lot) => [lot.lotId, lot]));
  const lotTable = (():
    | { title: string; quantityLabel?: string; rows: LotRow[]; more: number }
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
    const available = lotRows.flatMap(({ lotId }) =>
      lotId == null ? [] : [{ lotId }],
    );
    if (available.length)
      return {
        title: "후보 품목",
        rows: available.slice(0, MAX_CANDIDATE_ROWS),
        more: Math.max(available.length - MAX_CANDIDATE_ROWS, 0),
      };
    if (review.historicalLotId != null)
      return {
        title: "이전 연결 품목",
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
      memo: read("memo"),
      quantity: Number(read("quantity")),
      unitPrice: unitPrice ? Number(unitPrice) : undefined,
      saleAmount: Number(read("saleAmount")),
    });
  }

  const source = review.source;
  return (
    <section
      className="shrink-0 lg:border-t lg:border-border-strong lg:px-(--pane-x) lg:py-2"
      aria-label="선택한 결과 행"
    >
      <header className="mb-2 flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1 lg:mb-1.5">
        {/* On phones the sheet title already names the row and its status. */}
        <span
          className={`text-xs font-semibold text-muted-foreground lg:text-meta lg:font-normal ${correcting ? "" : "max-lg:hidden"}`}
        >
          {correcting ? "판독값 정정" : "선택한 행"}
        </span>
        <h3 className="text-base font-semibold max-lg:hidden">
          {label(row.auctionNumber)}
        </h3>
        {status && (
          <span
            className={`text-sm max-lg:hidden ${status === "CONFIRMED" ? "" : "font-semibold"} ${statusStyles[status]}`}
          >
            {statusLabels[status]}
          </span>
        )}
        <span className="text-xs text-muted-foreground lg:text-meta">
          {correcting && source
            ? `원래 판독: ${label(source.itemName)} ${source.grade ?? ""} · ${numberLabel(source.quantity, "분")} · ${numberLabel(source.saleAmount, "원")}`
            : excluded
              ? `제외 사유: ${rowChangeText(review.exclusion) || "–"}`
              : row.pageNumber == null
                ? "직접 추가"
                : `원본 ${row.pageNumber}쪽`}
        </span>
        <div className="ml-auto flex gap-1.5 max-lg:w-full max-lg:gap-2">
          {correcting ? (
            <>
              <Button
                type="button"
                size="sm"
                className={phoneButton}
                variant="outline"
                disabled={pending}
                onClick={() => setCorrecting(false)}
              >
                취소
              </Button>
              <Button
                type="submit"
                size="sm"
                className={phoneButton}
                form={formId}
                disabled={pending}
              >
                정정 저장
              </Button>
            </>
          ) : excluded ? (
            review.exclusion && (
              <Button
                type="button"
                size="sm"
                className={`${phoneButton} max-md:hidden`}
                variant="outline"
                disabled={pending}
                onClick={onRestore}
              >
                제외 취소
              </Button>
            )
          ) : (
            <>
              {review.correctable && (
                <Button
                  type="button"
                  size="sm"
                  className={phoneButton}
                  variant="outline"
                  disabled={pending}
                  onClick={() => {
                    setCorrected(false);
                    setCorrecting(true);
                  }}
                >
                  판독값 정정
                </Button>
              )}
              {row.resultId != null && (
                <Button
                  type="button"
                  size="sm"
                  className={phoneButton}
                  variant={connection ? "outline" : "default"}
                  disabled={pending || loading}
                  onClick={(event) =>
                    onOpenMatching(event.currentTarget, primaryLotId)
                  }
                >
                  경매 결과 매칭
                </Button>
              )}
              {row.resultId != null && connection?.correctable && (
                <Button
                  type="button"
                  size="sm"
                  className={`${phoneButton} max-md:hidden`}
                  variant="outline"
                  onClick={(event) =>
                    onChangeConnection(
                      event.currentTarget,
                      "correct",
                      row,
                      review,
                    )
                  }
                >
                  값 정정
                </Button>
              )}
              {row.resultId != null && connection && (
                <Button
                  type="button"
                  size="sm"
                  className={`${phoneButton} max-md:hidden`}
                  variant="destructive-outline"
                  onClick={(event) =>
                    onChangeConnection(
                      event.currentTarget,
                      "unlink",
                      row,
                      review,
                    )
                  }
                >
                  연결 취소
                </Button>
              )}
              {row.resultId != null && review.excludable && (
                <Button
                  type="button"
                  size="sm"
                  className={`${phoneButton} max-md:hidden`}
                  variant="destructive-outline"
                  disabled={pending}
                  onClick={(event) =>
                    onChangeConnection(
                      event.currentTarget,
                      "exclude",
                      row,
                      review,
                    )
                  }
                >
                  제외
                </Button>
              )}
            </>
          )}
        </div>
      </header>
      {(connection || excluded || review.excludable) && !correcting && (
        <p className="mb-2 text-xs text-muted-foreground md:hidden">
          {excluded
            ? "제외 취소는"
            : connection
              ? "값 정정, 연결 취소와 제외는"
              : "제외는"}{" "}
          PC·태블릿에서 할 수 있습니다.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {correcting ? (
        <form
          id={formId}
          onSubmit={submitCorrection}
          onInput={() => setCorrected(true)}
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
        <div className="flex flex-col gap-2">
          {notes.length > 0 && (
            <dl
              aria-label="표에 없는 판독 정보"
              className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-foreground-subtle lg:text-sm"
            >
              {notes.map(({ name, value, warning }) => (
                <div key={name} className="flex min-w-0 gap-1.5">
                  <dt className="shrink-0 text-muted-foreground lg:text-meta lg:leading-5">
                    {name}
                  </dt>
                  <dd
                    className={`min-w-0 font-semibold break-words lg:font-normal ${
                      warning ? "text-warning" : "lg:text-foreground"
                    }`}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {!excluded && (
            <section
              className={`${card} flex flex-col gap-1.5`}
              aria-label="출하 품목 연결 정보"
            >
              <div className="flex items-baseline justify-between gap-2 lg:justify-start">
                <h4 className={cardTitle}>출하 품목 연결</h4>
                <span
                  className={`text-xs font-semibold lg:text-sm lg:font-normal ${
                    status === "CONFIRMED" || status === "CORRECTION_REQUIRED"
                      ? statusStyles[status]
                      : "text-warning"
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
                // Phones: one line per lot; the seven columns would not fit.
                <div className="text-sm lg:hidden">
                  <p className="flex justify-between gap-2 border-b border-border-subtle pb-1 text-xs font-semibold text-muted-foreground">
                    <span>{lotTable.title}</span>
                    {lotTable.quantityLabel ? (
                      <span>{lotTable.quantityLabel}</span>
                    ) : null}
                  </p>
                  <ul className="divide-y divide-border-subtle">
                    {lotTable.rows.map(({ lotId, quantity }) => {
                      const lot = lots.get(lotId);
                      const facts = lot
                        ? [
                            lot.shipmentDate,
                            lot.auctionRound == null
                              ? null
                              : `${lot.auctionRound}회`,
                            lot.availableQuantity == null
                              ? null
                              : `연결 가능 ${numberLabel(lot.availableQuantity, "분")}`,
                          ].filter(Boolean)
                        : [];
                      return (
                        <li key={lotId} className="py-2">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="min-w-0">
                              <LotLink id={lotId} />
                            </span>
                            {lotTable.quantityLabel && quantity != null ? (
                              <span className="shrink-0 font-bold tabular-nums">
                                {numberLabel(quantity, "분")}
                              </span>
                            ) : null}
                          </span>
                          {lot?.varietyName || lot?.grade ? (
                            <span className="mt-0.5 block break-keep text-foreground-subtle">
                              {[lot.varietyName, lot.grade]
                                .filter(Boolean)
                                .join(" · ")}
                              {lot.gradeMatches ? (
                                <span className="ml-1 whitespace-nowrap text-accent-foreground">
                                  ✓ 등급 일치
                                </span>
                              ) : null}
                            </span>
                          ) : null}
                          {facts.length ? (
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {facts.join(" · ")}
                            </span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {connection?.lots?.length ? (
                <ConnectedLots lots={connection.lots} />
              ) : null}
              {lotTable && !connection?.lots?.length && (
                <table className="w-full table-fixed border-collapse text-sm max-lg:hidden">
                  <thead>
                    <tr className="border-b border-border-subtle text-left text-meta text-muted-foreground">
                      <th
                        scope="col"
                        className="h-7.5 w-[20%] px-2 font-normal first:pl-0 last:pr-0"
                      >
                        {lotTable.title}
                      </th>
                      <th
                        scope="col"
                        className="w-[22%] px-2 font-normal first:pl-0 last:pr-0"
                      >
                        품종
                      </th>
                      <th
                        scope="col"
                        className="w-[10%] px-2 font-normal first:pl-0 last:pr-0"
                      >
                        등급
                      </th>
                      <th
                        scope="col"
                        className="w-[15%] px-2 font-normal first:pl-0 last:pr-0"
                      >
                        출하일
                      </th>
                      <th
                        scope="col"
                        className="w-[9%] px-2 font-normal first:pl-0 last:pr-0"
                      >
                        회차
                      </th>
                      <th
                        scope="col"
                        className="w-[12%] px-2 text-right font-normal first:pl-0 last:pr-0"
                      >
                        연결 가능
                      </th>
                      {lotTable.quantityLabel && (
                        <th
                          scope="col"
                          className="w-[12%] px-2 text-right font-normal first:pl-0 last:pr-0"
                        >
                          {lotTable.quantityLabel}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {lotTable.rows.map(({ lotId, quantity }) => {
                      const lot = lots.get(lotId);
                      return (
                        <tr
                          key={lotId}
                          className="border-b border-border-subtle"
                        >
                          <th
                            scope="row"
                            className="h-9 px-2 text-left first:pl-0 last:pr-0"
                          >
                            <LotLink id={lotId} />
                          </th>
                          <td className="truncate px-2 first:pl-0 last:pr-0">
                            {lot?.varietyName ?? "–"}
                          </td>
                          <td className="truncate px-2 first:pl-0 last:pr-0">
                            {lot?.grade ?? "–"}
                            {lot?.gradeMatches && (
                              <span
                                className="ml-1 text-accent-foreground"
                                aria-label="등급 일치"
                              >
                                ✓
                              </span>
                            )}
                          </td>
                          <td className="px-2 tabular-nums first:pl-0 last:pr-0">
                            {lot?.shipmentDate ?? "–"}
                          </td>
                          <td className="px-2 tabular-nums first:pl-0 last:pr-0">
                            {lot?.auctionRound == null
                              ? "–"
                              : `${lot.auctionRound}회`}
                          </td>
                          <td className="px-2 text-right tabular-nums first:pl-0 last:pr-0">
                            {lot?.availableQuantity == null
                              ? "–"
                              : numberLabel(lot.availableQuantity, "분")}
                          </td>
                          {lotTable.quantityLabel && (
                            <td className="px-2 text-right font-semibold tabular-nums first:pl-0 last:pr-0">
                              {quantity == null
                                ? "–"
                                : numberLabel(quantity, "분")}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              {lotTable && lotTable.more > 0 && (
                <p className="text-xs text-muted-foreground lg:text-meta">
                  후보 {lotTable.more.toLocaleString("ko-KR")}건 더 있음 · 매칭
                  화면에서 확인
                </p>
              )}
              {review.matchingReason && (
                <p className="rounded-sm bg-muted px-2 py-1 text-xs text-foreground-subtle lg:bg-transparent lg:p-0 lg:text-sm">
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
                <p
                  role="status"
                  className="text-xs text-muted-foreground lg:text-meta"
                >
                  출하 품목 연결 정보를 불러오는 중입니다.
                </p>
              )}
              {review.correctable && !loading && !lotRows.length && (
                <p className="text-xs text-muted-foreground lg:text-meta">
                  연결할 출하 품목 후보가 없습니다.
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </section>
  );
}

function ConnectedLots({
  lots,
}: {
  lots: components["schemas"]["ConnectedLot"][];
}) {
  return (
    <table className="w-full table-fixed border-collapse text-sm max-lg:hidden">
      <thead>
        <tr className="border-b border-border-subtle text-left text-meta text-muted-foreground">
          <th
            scope="col"
            className="h-7.5 px-2 font-normal first:pl-0 last:pr-0"
          >
            연결된 출하 품목
          </th>
          <th
            scope="col"
            className="w-[20%] px-2 font-normal first:pl-0 last:pr-0"
          >
            전표
          </th>
          <th
            scope="col"
            className="w-[18%] px-2 font-normal first:pl-0 last:pr-0"
          >
            출하일
          </th>
          <th
            scope="col"
            className="w-[15%] px-2 text-right font-normal first:pl-0 last:pr-0"
          >
            연결 수량
          </th>
        </tr>
      </thead>
      <tbody>
        {lots.map((lot) => (
          <tr key={lot.lotId} className="border-b border-border-subtle">
            <th
              scope="row"
              className="h-9 truncate px-2 text-left first:pl-0 last:pr-0"
            >
              {lot.lotId != null && (
                <LotLink id={lot.lotId}>
                  {[lot.varietyName, lot.grade].filter(Boolean).join(" ")}
                </LotLink>
              )}
            </th>
            <td className="px-2 tabular-nums first:pl-0 last:pr-0">
              {lot.documentId == null ? "–" : `#${lot.documentId}`}
            </td>
            <td className="px-2 tabular-nums first:pl-0 last:pr-0">
              {lot.shipmentDate ?? "–"}
            </td>
            <td className="px-2 text-right font-semibold tabular-nums first:pl-0 last:pr-0">
              {numberLabel(lot.quantity, "분")}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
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
      className={`grid min-w-0 gap-1 text-xs font-semibold text-foreground-subtle lg:text-meta lg:font-normal lg:text-muted-foreground ${
        full ? "col-span-full" : wide ? "col-span-2" : ""
      }`}
    >
      {name}
      {children}
    </label>
  );
}

function LotLink({ id, children }: { id: number; children?: ReactNode }) {
  return (
    <Link
      className={link}
      href={salesHref("auction", { lotId: id, ...MOBILE_DETAIL_LINK }) as Route}
    >
      {children || `출하 품목 #${id}`}
    </Link>
  );
}
