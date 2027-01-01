"use client";

import { useState } from "react";
import { transitionWorkOperationTarget } from "../../../api/workRecordApi";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import type { WorkExecutionDialogProps } from "../../../model/operation/workExecution";
import { TextField } from "../../common/FormFields";
import { DialogFrame, DialogNotice } from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { Textarea } from "@/shared/ui/primitives/textarea";

export function DiscardExecutionDialog({
  operation,
  source,
  target,
  onClose,
  onSaved,
}: WorkExecutionDialogProps) {
  const { businessDate } = useRuntimeContext();
  const maximumQuantity = Math.min(
    source?.quantity ?? target.remainingQuantity,
    target.remainingQuantity,
  );
  const [discardQuantity, setDiscardQuantity] = useState(
    String(maximumQuantity),
  );
  const [worker, setWorker] = useState(operation.worker ?? "");
  const [reason, setReason] = useState("");
  const [completedDate, setCompletedDate] = useState(businessDate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (target.id == null) return;
    if (!completedDate) {
      setError("완료일을 입력해주세요.");
      return;
    }
    const quantity = Number(discardQuantity);
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > maximumQuantity
    ) {
      setError(`폐기 수량은 1 이상 ${maximumQuantity} 이하로 입력해주세요.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      onSaved(
        await transitionWorkOperationTarget(
          operation.id,
          target.id,
          "complete",
          worker.trim() || null,
          {
            discardQuantity: quantity,
            reason: reason.trim() || null,
          },
          completedDate,
        ),
      );
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "폐기 작업을 실행하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogFrame
      title="폐기 결과"
      context={source?.varietyName ?? target.varietyName}
      facts={[
        {
          label: "현재",
          value: `${source?.quantity ?? target.quantitySnapshot}분`,
        },
        { label: "작업 잔여", value: `${target.remainingQuantity}분` },
      ]}
      width="max-w-lg"
      phoneBack="작업 상세"
      form
      saving={saving}
      error={error}
      actions={
        <Button
          variant="destructive-outline"
          disabled={saving}
          onClick={() => void submit()}
        >
          {saving ? "처리 중" : "폐기 결과 저장"}
        </Button>
      }
      onClose={onClose}
    >
      <CardFields>
        <CardRow>
          <FormField label="폐기 수량" required>
            <span className="flex items-center gap-2">
              <Input
                required
                type="number"
                value={discardQuantity}
                onChange={(event) => setDiscardQuantity(event.target.value)}
              />
              <Button
                variant="link"
                size="sm"
                onClick={() => setDiscardQuantity(String(maximumQuantity))}
              >
                전량 입력
              </Button>
            </span>
          </FormField>
          <TextField
            label="완료일"
            max={businessDate}
            required
            type="date"
            value={completedDate}
            onChange={setCompletedDate}
          />
        </CardRow>
      </CardFields>
      <CardFields>
        <CardRow>
          <FormField label="폐기 사유">
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>
          <TextField label="작업자" value={worker} onChange={setWorker} />
        </CardRow>
      </CardFields>
      <DialogNotice tone="warning">
        일부만 폐기하면 남은 수량을 유지하고, 전량 폐기하면 난 묶음이 폐기
        상태가 됩니다.
      </DialogNotice>
    </DialogFrame>
  );
}
