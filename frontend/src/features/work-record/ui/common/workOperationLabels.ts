import type { WorkOperation } from "@/entities/farm/types";
import type { StatusBadgeTone } from "@/shared/ui/StatusBadge";

export function operationStatusLabel(status: WorkOperation["status"]) {
  return {
    PLANNED: "계획",
    IN_PROGRESS: "진행 중",
    PAUSED: "일시중지",
    COMPLETED: "완료",
    STOPPED: "종료",
    CANCELED: "취소",
    VOIDED: "취소",
  }[status];
}

export function operationStatusTone(
  status: WorkOperation["status"],
): StatusBadgeTone {
  if (status === "PAUSED") return "orange";
  if (status === "COMPLETED" || status === "STOPPED") return "green";
  if (status === "CANCELED" || status === "VOIDED") return "gray";
  return "blue";
}

export function targetStatusTone(
  status: WorkOperation["targets"][number]["executionStatus"],
): StatusBadgeTone {
  if (status === "FAILED") return "red";
  if (status === "PARTIALLY_COMPLETED") return "orange";
  if (status === "COMPLETED") return "green";
  if (status === "SKIPPED" || status === "CANCELED") return "gray";
  return "blue";
}

export function targetStatusLabel(
  status: WorkOperation["targets"][number]["executionStatus"],
) {
  return {
    PENDING: "대기",
    IN_PROGRESS: "진행 중",
    PARTIALLY_COMPLETED: "부분 완료",
    COMPLETED: "완료",
    SKIPPED: "건너뜀",
    CANCELED: "종료",
    FAILED: "실패",
  }[status];
}

/** `5묶음 · 525분` */
export function workTargetAmount({
  isInboundPotting,
  targetCount,
  targetQuantity,
}: {
  isInboundPotting: boolean;
  targetCount: number;
  targetQuantity: number;
}) {
  return `${isInboundPotting ? "입고 기록 " : ""}${targetCount.toLocaleString()}${
    isInboundPotting ? "건" : "묶음"
  } · ${targetQuantity.toLocaleString()}분`;
}
