import type { Group, Result, ResultFilter } from "./collectedAuctionDisplay";

export type ResultView = "rows" | "source";

export type ResultStatusFilter = { value: ResultFilter; count?: number };

/** 경매 결과 상세의 PC 화면과 휴대폰 화면이 함께 받는 값. */
export type CollectedAuctionDetailView = {
  group?: Group;
  rows: Result[];
  /** 고른 결과 행. 고르지 않았으면 첫 행이다. */
  selected?: Result;
  loading: boolean;
  error?: string;
  status: ResultFilter;
  page: number;
  hasNext?: boolean;
  view: ResultView;
  /** 결과지(팩스 문서)별 결과 행. */
  documents: ReadonlyMap<string, Result[]>;
  filters: ResultStatusFilter[];
  onSelect: (row: Result) => void;
  onStatusChange: (value: ResultFilter) => void;
  onPageChange: (value: number) => void;
  onViewChange: (value: ResultView) => void;
  onOpenMatching: (
    trigger: HTMLButtonElement,
    row: Result,
    preferredLotId?: number,
  ) => void;
};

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

export function resultStatusFilters(group?: Group): ResultStatusFilter[] {
  return group
    ? [
        { value: "", count: group.resultCount },
        { value: "MATCH_PENDING", count: group.pendingCount },
        { value: "REVIEW_REQUIRED", count: group.reviewCount },
        { value: "CONFIRMED", count: group.confirmedCount },
      ]
    : [];
}
