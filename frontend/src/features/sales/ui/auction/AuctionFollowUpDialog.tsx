"use client";

import { useId, useState, type FormEvent } from "react";
import type { AuctionLot } from "@/entities/farm/types";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import {
  DialogFrameLayout,
  DialogNotice,
  DialogWindow,
  type DialogFrameLayoutProps,
} from "@/shared/ui/DialogFrame";
import { CardFields, CardRow, SegmentedRadio } from "@/shared/ui/CardFields";
import type {
  AuctionArrival,
  AuctionFollowUp,
  AuctionFollowUpMethod,
} from "../../api/types";
import type { AuctionFollowUpInput } from "../../lib/auctionFollowUpRequest";
import { SalesReturnArrivalForm } from "../SalesReturnArrivalForm";
import { followUpLabels } from "../../lib/auctionDisplay";
import { Input } from "@/shared/ui/primitives/input";
import { FormField } from "@/shared/ui/FormField";
import { Button } from "@/shared/ui/primitives/button";

export function AuctionFollowUpDialog({
  mode,
  lot,
  summary,
  saving,
  blocked,
  unanswered,
  onClose,
  onReturnFocus,
  onSubmit,
}: {
  mode: "decision" | "arrival" | AuctionArrival;
  lot: AuctionLot;
  summary: AuctionFollowUp;
  saving: boolean;
  blocked: boolean;
  /** A request got no answer: its input is kept, to be sent again from the screen behind. */
  unanswered: boolean;
  onClose: () => void;
  onReturnFocus: () => void;
  onSubmit: (input: AuctionFollowUpInput) => Promise<void>;
}) {
  const formId = useId();
  const { businessDate } = useRuntimeContext();
  const [method, setMethod] = useState<AuctionFollowUpMethod | "">("");
  const [date, setDate] = useState(businessDate);
  const [reason, setReason] = useState("");
  const [worker, setWorker] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cancellation = typeof mode === "object" ? mode : null;
  // Without an unsold auction the remainder is not a failed one.
  const unsold = lot.followUpAttemptId != null;
  const title =
    mode === "decision"
      ? unsold
        ? "유찰 잔량 처리 방법 선택"
        : "잔량 처리 방법 선택"
      : mode === "arrival"
        ? "실제 반환품 도착 기록"
        : "도착 취소 정정";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      let input: AuctionFollowUpInput;
      if (mode === "decision") {
        if (!method || !summary.availableMethods.includes(method))
          throw new Error("처리 방법을 선택하세요.");
        input = {
          operation: "FOLLOW_UP",
          payload: {
            method,
            reason: reason.trim(),
            ...(worker.trim() ? { worker: worker.trim() } : {}),
          },
        };
      } else if (typeof mode === "object") {
        input = {
          operation: "ARRIVAL_CANCEL",
          arrivalId: mode.id,
          payload: {
            correctionDate: date,
            reason: reason.trim(),
            ...(worker.trim() ? { worker: worker.trim() } : {}),
          },
        };
      } else return;
      await onSubmit(input);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "저장하지 못했습니다.",
      );
    }
  }
  const frame: DialogFrameLayoutProps = {
    title,
    context: `출하 품목 #${lot.id} · ${lot.varietyName}`,
    phoneContext: `#${lot.id} · ${lot.varietyName}`,
    // Recording an arrival has many fields; the others are a choice and a reason.
    phoneBack: mode === "arrival" ? "농장 반환" : undefined,
    saving,
    closeLabel: unanswered ? "닫기" : undefined,
  };
  return (
    <DialogWindow
      {...frame}
      width={mode === "arrival" ? "max-w-2xl" : "max-w-xl"}
      form={!unanswered}
      returnFocus={onReturnFocus}
      onClose={onClose}
    >
      {mode === "arrival" ? (
        <SalesReturnArrivalForm
          frame={frame}
          pendingQuantity={summary.pendingQuantity}
          saving={saving}
          blocked={blocked}
          onSubmit={(payload) => onSubmit({ operation: "ARRIVAL", payload })}
        />
      ) : (
        <DialogFrameLayout
          {...frame}
          facts={[
            cancellation
              ? {
                  label: "취소할 도착",
                  value: `#${cancellation.id} · ${cancellation.quantity.toLocaleString()}분`,
                }
              : {
                  label: unsold ? "유찰 잔량" : "남은 수량",
                  value: `${summary.pendingQuantity.toLocaleString()}분`,
                },
          ]}
          error={error}
          closeLabel="닫기"
          actions={
            <Button form={formId} type="submit" disabled={blocked}>
              {saving
                ? "저장 중…"
                : mode === "decision"
                  ? "처리 방법 저장"
                  : "도착 취소 저장"}
            </Button>
          }
        >
          <form id={formId} onSubmit={submit}>
            <fieldset
              disabled={blocked}
              className="min-w-0 disabled:opacity-60"
            >
              {cancellation ? (
                <DialogNotice tone="warning">
                  {cancellation.recordOnly
                    ? "도착 기록만 취소하며 농장 재고는 변경하지 않습니다."
                    : `생성 난 묶음 #${cancellation.orchidGroupId}의 재고 효과도 취소합니다. 후속 사용을 먼저 정정해야 합니다.`}
                </DialogNotice>
              ) : (
                <DialogNotice>
                  {method === "FARM_RETURN"
                    ? "이 결정은 농장 재고를 만들지 않습니다. 도착한 뒤 수량과 배치를 기록하세요."
                    : method === "AUCTION_DISPOSAL"
                      ? "저장하면 잔량 전체의 경매장 처리가 완료됩니다. 농장 재고는 바뀌지 않습니다."
                      : "잔량 전체에 한 가지 방법을 선택합니다."}
                </DialogNotice>
              )}
              {mode === "decision" ? (
                <SegmentedRadio
                  wide
                  required
                  label="처리 방법"
                  value={method}
                  options={summary.availableMethods.map((choice) => ({
                    value: choice,
                    label: followUpLabels[choice],
                  }))}
                  onChange={setMethod}
                />
              ) : null}
              <CardFields>
                <CardRow>
                  {cancellation ? (
                    <FormField label="정정일">
                      <Input
                        type="date"
                        required
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                      />
                    </FormField>
                  ) : null}
                  <FormField
                    label={mode === "decision" ? "결정 사유" : "도착 취소 사유"}
                    required
                  >
                    <Input
                      required
                      maxLength={1000}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </FormField>
                  <FormField label="담당자 (선택)">
                    <Input
                      maxLength={100}
                      value={worker}
                      onChange={(e) => setWorker(e.target.value)}
                    />
                  </FormField>
                </CardRow>
              </CardFields>
            </fieldset>
          </form>
        </DialogFrameLayout>
      )}
    </DialogWindow>
  );
}
