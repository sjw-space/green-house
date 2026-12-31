/**
 * Whether the URL names a row but no page, as links to a row do: its position then picks the page,
 * and the list waits for it instead of loading the first page for nothing.
 */
export function opensOnRowPage(state: {
  selectedId: number | null;
  pageInUrl: boolean;
  filtered: boolean;
}) {
  return state.selectedId != null && !state.pageInUrl && !state.filtered;
}

/** The list page a row at this 0-based position is on. */
export function pageOfPosition(position: number, size: number) {
  return Math.floor(position / size);
}

/**
 * The list page to move to so the row the URL names is listed and selected, or null to stay.
 * Only the unfiltered list has a known position; filtered lists keep their page.
 */
export function requestedListPage(state: {
  listed: boolean;
  filtered: boolean;
  position: number | undefined;
  size: number;
  page: number;
}): number | null {
  if (state.listed || state.filtered || state.position === undefined)
    return null;
  const target = pageOfPosition(state.position, state.size);
  return target === state.page ? null : target;
}
