import type { OpenConnectionTask } from "./CollectedAuctionConnectionDialog";
import type { Group, Result, ResultFilter } from "./collectedAuctionDisplay";

export type ResultView = "rows" | "source";

/** 한 경매의 결과는 결과지 몇 장이라 쪽을 나누지 않고 한 번에 받는다. API가 받는 최대치다. */
export const RESULT_ROW_LIMIT = 100;
export const truncatedRowsText = `결과가 많아 앞의 ${RESULT_ROW_LIMIT}건만 보입니다. 상태를 고르거나 경매번호로 찾아 주세요.`;

export type ResultStatusFilter = { value: ResultFilter; count?: number };

/** 경매 결과 상세의 PC 화면과 휴대폰 화면이 함께 받는 값. */
export type CollectedAuctionDetailView = {
  group?: Group;
  rows: Result[];
  /** 고른 결과 행. 고르지 않았으면 첫 행이다. */
  selected?: Result;
  /** URL이 가리키는 결과 행이 지금 목록에 있을 때의 그 행. 첫 행 자동 선택과 구분한다. */
  requested?: Result;
  /** URL이 결과 행을 가리키는지. 가리키는 행이 목록에서 빠졌어도 true다. */
  rowRequested: boolean;
  loading: boolean;
  error?: string;
  status: ResultFilter;
  /** 한 번에 받는 수(`RESULT_ROW_LIMIT`)보다 결과 행이 많아 뒤쪽이 빠졌는지. */
  truncated?: boolean;
  view: ResultView;
  /** 결과지(팩스 문서)별 결과 행. 상태 탭을 바꿔도 묶음의 결과지가 그대로 남는다. */
  documents: ReadonlyMap<string, Result[]>;
  filters: ResultStatusFilter[];
  onSelect: (row: Result) => void;
  /** URL에서 결과 행 선택을 지운다(기록을 남기지 않음). */
  onClearRow: () => void;
  onStatusChange: (value: ResultFilter) => void;
  onViewChange: (value: ResultView) => void;
  onOpenMatching: (
    trigger: HTMLButtonElement,
    row: Result,
    preferredLotId?: number,
  ) => void;
  onChangeConnection: OpenConnectionTask;
  onAddRow: (trigger: HTMLButtonElement) => void;
};

/** 같은 결과지의 행을 모은다. 앞에 온 행의 결과지가 먼저 나온다. */
export function resultDocuments(rows: Result[]) {
  const documents = new Map<string, Result[]>();
  for (const row of rows) {
    const key = row.documentId ?? row.originalPath;
    if (!key) continue;
    const document = documents.get(key);
    if (document) document.push(row);
    else documents.set(key, [row]);
  }
  return documents;
}

/** 제외 탭은 제외한 줄이 있거나 그 탭을 보고 있을 때만 나온다. */
export function resultStatusFilters(
  group: Group | undefined,
  status: ResultFilter,
): ResultStatusFilter[] {
  const excluded = group?.excludedCount ?? 0;
  return group
    ? [
        { value: "", count: (group.resultCount ?? 0) + excluded },
        { value: "MATCH_PENDING", count: group.pendingCount },
        { value: "REVIEW_REQUIRED", count: group.reviewCount },
        { value: "CONFIRMED", count: group.confirmedCount },
        ...(excluded > 0 || status === "EXCLUDED"
          ? [{ value: "EXCLUDED" as const, count: excluded }]
          : []),
      ]
    : [];
}
