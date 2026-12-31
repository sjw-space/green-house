import type { components } from "@/shared/api/generated/openapi";

type SheetPosition = components["schemas"]["AuctionSheetPosition"];

/** A result sheet and the page to open it at; any result printed on it opens its photo. */
export type AuctionSheetRef = {
  documentId: string;
  resultId: number;
  page: number;
};

type PrintedRow = { resultId?: number; sheet?: SheetPosition | null };
export type DatedRow<Row extends PrintedRow> = { row: Row; date: string };

/** The sheets the rows are printed on, each once and opening at the page of its first row. */
export function sheetsOf(rows: readonly PrintedRow[]): AuctionSheetRef[] {
  const sheets = new Map<string, AuctionSheetRef>();
  for (const { resultId, sheet } of rows) {
    if (resultId == null || !sheet?.documentId) continue;
    if (sheets.has(sheet.documentId)) continue;
    sheets.set(sheet.documentId, {
      documentId: sheet.documentId,
      resultId,
      page: sheet.page ?? 1,
    });
  }
  return [...sheets.values()];
}

/** Where to look on the sheet: `1쪽 7·8·9행, 2쪽 1행`. Empty when nothing is printed on it. */
export function sheetRowsLabel(
  positions: readonly (SheetPosition | null | undefined)[],
  documentId?: string,
) {
  const pages = new Map<number, Set<number>>();
  for (const position of positions) {
    if (position?.page == null || position.row == null) continue;
    if (documentId != null && position.documentId !== documentId) continue;
    const rows = pages.get(position.page) ?? new Set<number>();
    pages.set(position.page, rows.add(position.row));
  }
  return [...pages]
    .sort(([left], [right]) => left - right)
    .map(
      ([page, rows]) =>
        `${page}쪽 ${[...rows].sort((left, right) => left - right).join("·")}행`,
    )
    .join(", ");
}

/**
 * The result row whose sheet the matching window shows: the row last pressed, else a checked one,
 * else one linked to the chosen lot, else the first sheet of an auction on or after `from`.
 */
export function rowForSheet<Row extends PrintedRow>({
  pressed,
  picked,
  linked,
  listed,
  from,
}: {
  pressed?: DatedRow<Row>;
  picked: readonly DatedRow<Row>[];
  linked: readonly DatedRow<Row>[];
  /** All rows in the list, by auction date. */
  listed: readonly DatedRow<Row>[];
  from: string;
}): DatedRow<Row> | undefined {
  const printed = ({ row }: DatedRow<Row>) => row.sheet?.documentId != null;
  return (
    [...(pressed ? [pressed] : []), ...picked, ...linked].find(printed) ??
    listed.find((entry) => entry.date >= from && printed(entry)) ??
    listed.findLast(printed)
  );
}
