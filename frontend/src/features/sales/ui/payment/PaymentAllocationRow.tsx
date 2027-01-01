"use client";

import { DialogNotice } from "@/shared/ui/DialogFrame";
import { CardFields, CardLine, CardRow } from "@/shared/ui/CardFields";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PaginationControls } from "@/shared/ui/PaginationControls";
import {
  getAllocationReceipts,
  getAllocationReceipt,
  getAllocationTargets,
} from "../../api/salesApi";
import type { AllocationTargetType } from "../../api/types";
import { type AllocationDraft } from "../../lib/paymentAllocationPayload";
import { salesQueryKeys } from "../../model/salesQueryKeys";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";

export const typeLabel = (type: AllocationTargetType) =>
  type === "SALES_SLIP"
    ? "일반 판매 전표"
    : type === "AUCTION_PROCEEDS"
      ? "경매 대금"
      : type;

export function AllocationRow({
  partnerId,
  row,
  types,
  correcting,
  onChange,
}: {
  partnerId: number;
  row: AllocationDraft;
  types: AllocationTargetType[];
  correcting: boolean;
  onChange: (row: AllocationDraft) => void;
}) {
  const [sourcePage, setSourcePage] = useState(0);
  const [targetPage, setTargetPage] = useState(0);
  const [keyword, setKeyword] = useState("");
  const sources = useQuery({
    queryKey: salesQueryKeys.payments.allocationSources(partnerId, sourcePage),
    queryFn: ({ signal }) =>
      getAllocationReceipts(partnerId, sourcePage, signal),
  });
  const selectedSource = useQuery({
    queryKey: salesQueryKeys.payments.allocationReceipt(
      partnerId,
      Number(row.receiptId),
    ),
    queryFn: ({ signal }) =>
      getAllocationReceipt(partnerId, Number(row.receiptId), signal),
    enabled: !!row.receiptId,
  });
  const targets = useQuery({
    queryKey: salesQueryKeys.payments.allocationTargets(
      partnerId,
      row.targetType,
      keyword,
      targetPage,
    ),
    queryFn: ({ signal }) =>
      getAllocationTargets(
        partnerId,
        row.targetType as AllocationTargetType,
        keyword,
        targetPage,
        signal,
      ),
    enabled: !!row.targetType,
  });
  const options = sources.data?.content ?? [];
  const extra =
    selectedSource.data &&
    !options.some((item) => item.id === selectedSource.data.id)
      ? [selectedSource.data]
      : [];
  return (
    <>
      <CardFields>
        <CardRow>
          <FormField label="배분할 수납">
            <NativeSelect
              required
              aria-label="배분할 수납"
              value={row.receiptId}
              onChange={(e) => onChange({ ...row, receiptId: e.target.value })}
            >
              <option value="">선택</option>
              {[...extra, ...options].map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                  disabled={
                    !(
                      item.allocationAllowed ||
                      (correcting && item.correctionAllowed)
                    )
                  }
                >
                  #{item.id} · 미배분 {item.availableAmount.toLocaleString()}원
                </option>
              ))}
            </NativeSelect>
          </FormField>
        </CardRow>
        {(sources.data?.totalPages ?? 0) > 1 ? (
          <CardLine>
            <PaginationControls
              pageIndex={sourcePage}
              pageCount={sources.data?.totalPages ?? 0}
              onPageChange={setSourcePage}
            />
          </CardLine>
        ) : null}
      </CardFields>
      {sources.isError ? (
        <LookupError
          message="수납 조회 실패"
          onRetry={() => void sources.refetch()}
        />
      ) : null}
      {selectedSource.isError ? (
        <LookupError message="선택 수납 확인 실패" />
      ) : null}
      <CardFields>
        <CardRow columns={2}>
          <FormField label="대상 종류">
            <NativeSelect
              required
              aria-label="대상 종류"
              value={row.targetType}
              onChange={(e) => {
                setTargetPage(0);
                onChange({
                  ...row,
                  targetType: e.target.value as AllocationTargetType,
                  targetId: "",
                });
              }}
            >
              <option value="">선택</option>
              {types.map((type) => (
                <option key={type} value={type}>
                  {typeLabel(type)}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="번호 검색">
            <Input
              aria-label="대상 번호 검색"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setTargetPage(0);
                onChange({ ...row, targetId: "" });
              }}
            />
          </FormField>
        </CardRow>
        <CardRow>
          <FormField label="배분 대상">
            <NativeSelect
              required
              aria-label="배분 대상"
              value={row.targetId}
              onChange={(e) => onChange({ ...row, targetId: e.target.value })}
            >
              <option value="">선택</option>
              {targets.data?.content.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                  disabled={
                    !(correcting
                      ? item.correctionAllowed
                      : item.allocationAllowed)
                  }
                >
                  {item.sourceReference ?? `#${item.id}`} · 배분 가능{" "}
                  {item.availableAmount == null
                    ? "미확인"
                    : `${item.availableAmount.toLocaleString()}원`}
                  {item.reviewRequired ? " · 검토 필요" : ""}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        </CardRow>
        {(targets.data?.totalPages ?? 0) > 1 ? (
          <CardLine>
            <PaginationControls
              pageIndex={targetPage}
              pageCount={targets.data?.totalPages ?? 0}
              onPageChange={(next) => {
                setTargetPage(next);
                onChange({ ...row, targetId: "" });
              }}
            />
          </CardLine>
        ) : null}
        <CardRow>
          <FormField label="배분액">
            <Input
              required
              type="number"
              min="1"
              max={Number.MAX_SAFE_INTEGER}
              step="1"
              value={row.amount}
              onChange={(e) => onChange({ ...row, amount: e.target.value })}
            />
          </FormField>
        </CardRow>
      </CardFields>
      {targets.isError ? (
        <LookupError
          message="대상 조회 실패"
          onRetry={() => void targets.refetch()}
        />
      ) : null}
    </>
  );
}

function LookupError({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <DialogNotice tone="bad">
      <p role="alert">
        {message}{" "}
        {onRetry ? (
          <button
            type="button"
            className="font-semibold underline"
            onClick={onRetry}
          >
            다시 조회
          </button>
        ) : null}
      </p>
    </DialogNotice>
  );
}
