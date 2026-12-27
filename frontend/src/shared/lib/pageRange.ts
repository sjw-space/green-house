// Widths of the rendered pagination items (h-8 buttons, gap-1), used to fit the bar.
const ITEM_GAP = 4;
const EDGE_ITEM_WIDTH = 44;

export type PageItem = number | "gap-start" | "gap-end";

/** How many page numbers and "..." fit between the previous and next buttons. */
export function pageSlots(width: number, pageCount: number) {
  // Page buttons grow with their digits (min-w-8 up to one digit).
  const digits = String(Math.max(1, pageCount)).length;
  const itemWidth = digits <= 1 ? 32 : digits === 2 ? 36 : 44;
  return Math.max(
    1,
    Math.floor(
      (width - 2 * (EDGE_ITEM_WIDTH + ITEM_GAP) + ITEM_GAP) /
        (itemWidth + ITEM_GAP),
    ),
  );
}

/**
 * Page indexes (0-based) to show in `slots` places: every page when they fit, otherwise
 * the first and last page, the pages around `current`, and "..." for the rest.
 */
export function pageItems(
  pageCount: number,
  current: number,
  slots: number,
): PageItem[] {
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index);
  if (pageCount <= slots) return range(0, pageCount - 1);
  if (slots < 5) return [current];
  const last = pageCount - 1;
  // Near an edge one "..." is enough: first + window + ... + last. The window must also
  // hold the page after (or before) the current one, or it could only be reached by "다음".
  if (current <= slots - 4) return [...range(0, slots - 3), "gap-end", last];
  if (current >= last - (slots - 4))
    return [0, "gap-start", ...range(last - (slots - 3), last)];
  const size = slots - 4;
  // Too narrow for first + ... + three pages + ... + last: the neighbours of the current
  // page matter more than the first and last page, which "이전"/"다음" still reach.
  if (size < 3) {
    const start = Math.min(
      Math.max(0, current - Math.floor((slots - 1) / 2)),
      pageCount - slots,
    );
    return range(start, start + slots - 1);
  }
  const from = Math.min(
    Math.max(1, current - Math.floor((size - 1) / 2)),
    last - size,
  );
  return [0, "gap-start", ...range(from, from + size - 1), "gap-end", last];
}
