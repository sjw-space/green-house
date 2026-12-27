"use client";

import type { WorkOperation } from "@/entities/farm/types";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { Button } from "@/shared/ui/primitives/button";

export function WorkOperationEndRemainingDialog({
  operation,
  loading,
  onClose,
  onConfirm,
}: {
  operation: WorkOperation;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const preserved = operation.progress.completed + operation.progress.skipped;
  const remaining =
    operation.progress.pending +
    operation.progress.inProgress +
    operation.progress.partial +
    operation.progress.failed;

  return (
    <Dialog open saving={loading} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-md rounded-lg p-0"
        phoneSheet={{ title: "남은 작업 종료" }}
      >
        <header className="border-b border-[#e4e9e3] p-5 pr-14 max-lg:border-0 max-lg:px-4 max-lg:py-0">
          <DialogTitle className="text-lg font-bold text-foreground max-lg:hidden">
            남은 작업 종료
          </DialogTitle>
          <DialogDescription className="mt-1 text-sm text-neutral">
            완료된 기록과 적용 효과는 그대로 유지됩니다.
          </DialogDescription>
        </header>
        <div className="space-y-3 p-5 text-sm text-[#435047] max-lg:px-4 max-lg:py-3">
          <p className="rounded-md border border-border bg-muted p-3">
            완료·건너뜀 {preserved}건은 유지하고, 남은 {remaining}건을
            종료합니다.
          </p>
          <p>종료한 뒤에는 이 작업을 추가로 실행할 수 없습니다.</p>
        </div>
        <DialogActions
          flush
          className="flex justify-end gap-2 border-t border-[#e4e9e3] p-4"
        >
          <Button
            variant="outline"
            className="max-lg:hidden"
            disabled={loading}
            type="button"
            onClick={onClose}
          >
            닫기
          </Button>
          <button
            className="rounded-md bg-[#765f5a] px-4 py-2 text-sm font-bold text-white disabled:opacity-45"
            disabled={loading}
            type="button"
            onClick={onConfirm}
          >
            {loading ? "종료 중…" : "남은 작업 종료"}
          </button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
