import type { components } from "@/shared/api/generated/openapi";
import type { StatusBadgeTone } from "@/shared/ui/StatusBadge";

export type Group = components["schemas"]["FaxAuctionResultGroup"];
export type Result = components["schemas"]["FaxAuctionResultRow"];
type Status = NonNullable<Result["status"]>;
export type ResultFilter = Exclude<Status, "CORRECTION_REQUIRED"> | "";

export const statusLabels: Record<Status, string> = {
  MATCH_PENDING: "매칭 대기",
  REVIEW_REQUIRED: "검토 필요",
  CONFIRMED: "연결 완료",
  CORRECTION_REQUIRED: "정정 검토",
  EXCLUDED: "제외됨",
};

export const statusStyles: Record<Status, string> = {
  MATCH_PENDING: "text-info",
  REVIEW_REQUIRED: "text-warning",
  CONFIRMED: "text-foreground-subtle",
  CORRECTION_REQUIRED: "text-warning",
  EXCLUDED: "text-muted-foreground",
};

const statusTones: Record<Status, StatusBadgeTone> = {
  MATCH_PENDING: "blue",
  REVIEW_REQUIRED: "orange",
  CONFIRMED: "green",
  CORRECTION_REQUIRED: "orange",
  EXCLUDED: "gray",
};

const addedStatusLabels: Record<Status, string> = {
  ...statusLabels,
  MATCH_PENDING: "직접 추가 · 대기",
  REVIEW_REQUIRED: "직접 추가 · 검토",
  CONFIRMED: "직접 추가 · 연결",
  CORRECTION_REQUIRED: "직접 추가 · 정정",
};

/** 결과 행 목록의 상태. 직접 추가한 줄은 그 사실도 함께 보여준다. */
export function rowStatus(row: Result) {
  if (!row.status) return undefined;
  const added = row.added && row.status !== "EXCLUDED";
  return {
    text: (added ? addedStatusLabels : statusLabels)[row.status],
    className: statusStyles[row.status],
    tone: statusTones[row.status],
  };
}

/** 제외한 줄은 목록에 흐리게, 줄을 그어 남긴다. */
export function excludedText(row: Result) {
  return row.status === "EXCLUDED" ? "text-muted-foreground line-through" : "";
}

/** 결과지에서의 위치. 직접 추가한 줄은 위치가 없어 결과 번호로 구분한다. */
export function rowKey(row: Result) {
  return row.pageNumber == null
    ? `added/${row.resultId}`
    : `${row.documentId}/${row.pageNumber}/${row.rowNumber}`;
}

export function rowPlace(row: Result) {
  return row.pageNumber == null
    ? "직접 추가한 줄"
    : `${row.pageNumber}쪽 ${row.rowNumber}행`;
}

export function label(value: string | null | undefined) {
  return value || "판독 불가";
}

export function numberLabel(value: number | null | undefined, unit = "") {
  return value == null
    ? "판독 불가"
    : `${value.toLocaleString("ko-KR")}${unit}`;
}

export function memoLabel(row: Result) {
  return row.memo?.trim()
    ? row.memo
    : row.reviewFields?.includes("memo")
      ? "판독 불가"
      : "빈칸";
}

export function gradeLabel(row: Result) {
  return row.grade || (row.reviewFields?.includes("grade") ? "판독 불가" : "–");
}
