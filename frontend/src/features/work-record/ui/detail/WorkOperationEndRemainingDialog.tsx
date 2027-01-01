"use client";

import type { WorkOperation } from "@/entities/farm/types";
import { DialogCard, DialogFrame } from "@/shared/ui/DialogFrame";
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
    <DialogFrame
      title="남은 작업 종료"
      facts={[
        { label: "유지", value: `${preserved}건`, tone: "good" },
        { label: "종료", value: `${remaining}건`, tone: "bad" },
      ]}
      width="max-w-md"
      saving={loading}
      closeLabel="닫기"
      actions={
        <Button
          variant="destructive-outline"
          disabled={loading}
          onClick={onConfirm}
        >
          {loading ? "종료 중…" : "남은 작업 종료"}
        </Button>
      }
      onClose={onClose}
    >
      <DialogCard className="space-y-1.5 break-keep">
        <p>
          완료·건너뜀 {preserved}건은 유지하고, 남은 {remaining}건을 종료합니다.
          완료된 기록과 적용 효과는 그대로 남습니다.
        </p>
        <p>종료한 뒤에는 이 작업을 추가로 실행할 수 없습니다.</p>
      </DialogCard>
    </DialogFrame>
  );
}
