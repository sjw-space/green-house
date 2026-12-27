"use client";

import { useState } from "react";
import { X } from "lucide-react";
import {
  PottingExecutionForm,
  type PottingExecutionValues,
} from "@/entities/farm/ui/PottingExecutionForm";
import { transitionWorkOperationTarget } from "../../../api/workRecordApi";
import type { WorkExecutionDialogProps } from "../../../model/operation/workExecution";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";

export function PottingExecutionDialog({
  houses,
  operation,
  target,
  onClose,
  onSaved,
}: WorkExecutionDialogProps) {
  const [saving, setSaving] = useState(false);

  async function complete(values: PottingExecutionValues) {
    if (target.id == null) {
      throw new Error("포트 작업 대상을 찾을 수 없습니다.");
    }
    setSaving(true);
    try {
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
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={true}
      saving={saving}
      confirmDiscard
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="z-[1301] max-h-[calc(100dvh-2rem)] max-w-3xl overflow-y-auto rounded-lg bg-white p-5 shadow-2xl"
        overlayClassName="z-[1300] bg-black/45"
        phoneScreen={{ title: "포트 작업 실행 입력", back: "작업 상세" }}
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">포트 작업 실행 입력</DialogTitle>
        <DialogBody>
          <header className="flex items-start justify-between gap-3 border-b pb-4 max-lg:border-0 max-lg:pb-0">
            <div>
              <h3 className="font-bold text-foreground max-lg:hidden">
                포트 작업 실행 입력
              </h3>
              <p className="mt-1 text-xs text-muted-foreground max-lg:mt-0 max-lg:text-sm">
                {target.varietyName} · 계획 #{operation.id}
              </p>
            </div>
            <button
              type="button"
              aria-label="닫기"
              className="max-lg:hidden"
              onClick={onClose}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>
          <PottingExecutionForm
            houses={houses}
            initialActualQuantity={Math.max(1, target.quantitySnapshot)}
            initialAgeYear={target.ageYearSnapshot}
            initialPotSize={target.potSizeSnapshot}
            initialWorker={operation.worker}
            subject={target.varietyName}
            onCancel={onClose}
            onSubmit={complete}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
