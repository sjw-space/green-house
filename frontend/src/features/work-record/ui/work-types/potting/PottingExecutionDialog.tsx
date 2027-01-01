"use client";

import {
  PottingExecutionForm,
  type PottingExecutionValues,
} from "@/entities/farm/ui/PottingExecutionForm";
import { transitionWorkOperationTarget } from "../../../api/workRecordApi";
import type { WorkExecutionDialogProps } from "../../../model/operation/workExecution";

export function PottingExecutionDialog({
  houses,
  operation,
  target,
  onClose,
  onSaved,
}: WorkExecutionDialogProps) {
  async function complete(values: PottingExecutionValues) {
    if (target.id == null) {
      throw new Error("포트 작업 대상을 찾을 수 없습니다.");
    }
    const updated = await transitionWorkOperationTarget(
      operation.id,
      target.id,
      "complete",
      values.worker ?? null,
      values,
      values.pottingDate,
    );
    onSaved(updated);
    onClose();
  }

  return (
    <PottingExecutionForm
      houses={houses}
      initialActualQuantity={Math.max(1, target.quantitySnapshot)}
      initialAgeYear={target.ageYearSnapshot}
      initialPotSize={target.potSizeSnapshot}
      initialWorker={operation.worker}
      dialog={{
        title: "포트 작업 실행 입력",
        subject: target.varietyName,
        context: `계획 #${operation.id}`,
        phoneBack: "작업 상세",
        submitLabel: "포트 작업 완료",
        onClose,
      }}
      onSubmit={complete}
    />
  );
}
