/** The first preview was 176px wide; twice the width and height is the size it opens with. */
export const DEFAULT_PREVIEW_WIDTH = 352;
export const MIN_PREVIEW_WIDTH = 176;
const MARGIN = 8;
/** Padding, border and the caption under the square photo. */
const CAPTION_HEIGHT = 24;

export const PREVIEW_EDGES = [
  "n",
  "s",
  "w",
  "e",
  "nw",
  "ne",
  "sw",
  "se",
] as const;
export type PreviewEdge = (typeof PREVIEW_EDGES)[number];

type Size = { width: number; height: number };
type Point = { x: number; y: number };

/** The chosen width as far as the visible area allows. */
export function clampPreviewWidth(width: number, area?: Size) {
  if (!area) return width;
  const largest = Math.min(
    area.width - 2 * MARGIN,
    area.height - 2 * MARGIN - CAPTION_HEIGHT,
  );
  return Math.max(
    Math.min(MIN_PREVIEW_WIDTH, largest),
    Math.min(width, largest),
  );
}

/**
 * Size and place of the preview while an edge is dragged. The photo keeps its proportions and the
 * opposite edge stays where it is.
 */
export function resizedPreview({
  edge,
  origin,
  size,
  dx,
  dy,
  area,
}: {
  edge: PreviewEdge;
  origin: Point;
  size: Size;
  dx: number;
  dy: number;
  area?: Size;
}): { width: number; position: Point } {
  const horizontal = edge.includes("e") ? dx : edge.includes("w") ? -dx : null;
  const vertical = edge.includes("s") ? dy : edge.includes("n") ? -dy : null;
  // A corner follows whichever direction was moved further.
  const growth =
    horizontal === null
      ? vertical!
      : vertical === null || Math.abs(horizontal) >= Math.abs(vertical)
        ? horizontal
        : vertical;
  let width = clampPreviewWidth(size.width + growth, area);
  if (area) {
    const roomX = edge.includes("w")
      ? origin.x + size.width - MARGIN
      : area.width - origin.x - MARGIN;
    const roomY = edge.includes("n")
      ? origin.y + size.height - MARGIN
      : area.height - origin.y - MARGIN;
    width = Math.min(
      width,
      Math.max(MIN_PREVIEW_WIDTH, roomX),
      Math.max(MIN_PREVIEW_WIDTH, roomY - (size.height - size.width)),
    );
  }
  const change = width - size.width;
  return {
    width,
    position: {
      x: edge.includes("w") ? origin.x - change : origin.x,
      y: edge.includes("n") ? origin.y - change : origin.y,
    },
  };
}

/**
 * A place inside `area` where the preview does not cover `field`, if there is one. Above or below
 * comes first: beside it, the preview would cover the other fields of the same row.
 */
export function positionClearOf(
  position: Point,
  preview: Size,
  field: Point & Size,
  area: Size,
): Point {
  const gap = 12;
  const { x, y } = position;
  if (
    x >= field.x + field.width ||
    x + preview.width <= field.x ||
    y >= field.y + field.height ||
    y + preview.height <= field.y
  )
    return position;
  const nearestFirst = (a: Point, b: Point) =>
    Math.abs(a.x - x) +
    Math.abs(a.y - y) -
    (Math.abs(b.x - x) + Math.abs(b.y - y));
  return (
    [
      ...[
        { x, y: field.y - gap - preview.height },
        { x, y: field.y + field.height + gap },
      ].sort(nearestFirst),
      ...[
        { x: field.x - gap - preview.width, y },
        { x: field.x + field.width + gap, y },
      ].sort(nearestFirst),
    ].find(
      (at) =>
        at.x >= MARGIN &&
        at.y >= MARGIN &&
        at.x + preview.width <= area.width - MARGIN &&
        at.y + preview.height <= area.height - MARGIN,
    ) ?? position
  );
}
