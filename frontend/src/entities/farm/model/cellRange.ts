export type CellRange = { startCell: number; endCell: number };

/** The typed start cell, kept inside the bed; the end cell moves only when it would come first. */
export function withStartCell(
  range: CellRange,
  startCell: number,
  maxCell: number,
): CellRange {
  const start = clampCell(startCell, maxCell);
  return { startCell: start, endCell: Math.max(start, range.endCell) };
}

/** The typed end cell, kept inside the bed; the start cell moves only when it would come last. */
export function withEndCell(
  range: CellRange,
  endCell: number,
  maxCell: number,
): CellRange {
  const end = clampCell(endCell, maxCell);
  return { startCell: Math.min(range.startCell, end), endCell: end };
}

export function clampCell(value: number, maxCell: number) {
  if (Number.isNaN(value)) return 1;
  return Math.min(Math.max(Math.trunc(value), 1), maxCell);
}
