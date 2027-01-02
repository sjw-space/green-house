import type {
  DashboardAttention,
  DashboardAttentionType,
  DashboardOverview,
  DashboardTone,
} from "../model/types";

const ATTENTION_TEXT: Record<
  DashboardAttentionType,
  { label: string; unit: string }
> = {
  ABNORMAL_ORCHID_GROUPS: { label: "상태 이상 난 묶음", unit: "건" },
  AUCTION_REVIEW_REQUIRED: { label: "경매 결과 검수", unit: "건" },
  WARNING_ORCHID_GROUPS: { label: "주의 난 묶음", unit: "건" },
  AUCTION_RETURN_PENDING: { label: "경매 반환 대기", unit: "건" },
  DRAFT_SALES_SLIPS: { label: "작성중 전표", unit: "건" },
  OPEN_WORK_OPERATIONS: { label: "예정·진행 작업", unit: "건" },
};

const SEVERITY_TONE = {
  CRITICAL: "critical",
  WARNING: "warning",
  INFO: "info",
} as const satisfies Record<DashboardAttention["severity"], DashboardTone>;

const SEVERITY_BADGE = {
  CRITICAL: "긴급",
  WARNING: "주의",
  INFO: "확인",
} as const satisfies Record<DashboardAttention["severity"], string>;

/** Display text and tone for an attention item; the server decides severity and order. */
export function describeAttention(item: DashboardAttention) {
  return {
    ...ATTENTION_TEXT[item.type],
    badge: SEVERITY_BADGE[item.severity],
    tone: item.count > 0 ? SEVERITY_TONE[item.severity] : ("muted" as const),
  };
}

/** Where the items are or what they wait for; empty when there is nothing to do. */
export function attentionDetail(
  item: DashboardAttention,
  { houses, work }: Pick<DashboardOverview, "houses" | "work">,
) {
  if (item.count === 0) return "";
  const byHouse = (count: (house: (typeof houses)[number]) => number) =>
    houses
      .filter((house) => count(house) > 0)
      // No line break between a house and its count.
      .map(
        (house) => `${house.houseNumber}동\u00a0${formatCount(count(house))}`,
      )
      .join(" · ");
  switch (item.type) {
    case "ABNORMAL_ORCHID_GROUPS":
      return byHouse((house) => house.abnormalGroupCount);
    case "WARNING_ORCHID_GROUPS":
      return byHouse((house) => house.warningGroupCount);
    case "AUCTION_REVIEW_REQUIRED":
      return "검수가 필요한 출하 품목";
    case "AUCTION_RETURN_PENDING":
      return "반환을 기다리는 출하 품목";
    case "DRAFT_SALES_SLIPS":
      return "수량만 예약된 전표";
    case "OPEN_WORK_OPERATIONS":
      return `진행 ${formatCount(work.inProgressCount)} · 예정 ${formatCount(work.plannedCount)}`;
  }
}

export function formatCount(value: number) {
  return value.toLocaleString("ko-KR");
}

/** "2026-12-14" → "12-14" */
export function shortDate(date: string | null) {
  return date ? date.slice(5) : "-";
}

/** "2026-12-30" → "12월 30일 (수)" */
export function businessDayLabel(date: string) {
  // The day is the farm's already: read as UTC so that it does not move.
  const day = new Date(`${date}T00:00:00Z`);
  return `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일 (${"일월화수목금토"[day.getUTCDay()]})`;
}
