/** How wide a photo is opened: text of a sheet is then about as large as on paper. */
const READING_WIDTH_REM = 68.75;

/** `whole` shows all of the photo, `width` is for reading, a number is a width in px. */
export type PhotoSize = "whole" | "width" | number;

export type PhotoWidths = { whole: number; width: number; max: number };

/** The widths in px for a photo of `ratio` (width / height) in a view of this size. */
export function photoWidths(
  view: { width: number; height: number },
  ratio: number,
  remPx: number,
): PhotoWidths {
  const whole = Math.max(1, Math.min(view.width, view.height * ratio));
  const width = Math.max(
    whole,
    Math.min(view.width, READING_WIDTH_REM * remPx),
  );
  return { whole, width, max: Math.max(whole * 6, width * 3) };
}

export function shownPhotoWidth(size: PhotoSize, widths: PhotoWidths): number {
  return typeof size === "number"
    ? Math.min(widths.max, Math.max(widths.whole, size))
    : widths[size];
}

/** A width as it is kept: one of the two named sizes again when it comes down to it. */
export function photoSizeOf(width: number, widths: PhotoWidths): PhotoSize {
  const shown = shownPhotoWidth(width, widths);
  if (Math.abs(shown - widths.width) <= 1) return "width";
  return shown <= widths.whole + 1 ? "whole" : shown;
}

/** Two presses enlarge what was pressed, and two more bring the reading width back. */
export function pressedTwiceSize(
  size: PhotoSize,
  widths: PhotoWidths,
): PhotoSize {
  if (typeof size === "number") return "width";
  return size === "whole" && widths.width > widths.whole * 1.2
    ? "width"
    : Math.min(widths.width * 2, widths.max);
}
