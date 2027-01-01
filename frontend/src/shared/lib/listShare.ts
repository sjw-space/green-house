/** Neither side of a list/detail screen gets narrower than this, in rem. */
export const MIN_PANE_REM = 22;

/** The list's share of the screen, in percent, kept so that both sides have room. */
export function clampListShare(
  listWidth: number,
  totalWidth: number,
  remPx: number,
): number {
  const min = MIN_PANE_REM * remPx;
  const width = Math.max(min, Math.min(listWidth, totalWidth - min));
  return Math.round((width / totalWidth) * 1000) / 10;
}

export function parseListShare(raw: string | null): number | null {
  if (!raw) return null;
  const share = Number(raw);
  return share > 0 && share < 100 ? share : null;
}
