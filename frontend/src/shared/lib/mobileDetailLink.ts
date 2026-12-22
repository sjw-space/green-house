/**
 * Below 1024px a list and its detail take turns on the screen. `panel=detail` in the URL says
 * the detail is showing; the record itself stays in its own parameter.
 */
export const MOBILE_DETAIL_PARAM = "panel";
export const MOBILE_DETAIL_VALUE = "detail";

/** Query values for links that open one record: on a phone they land on its detail. */
export const MOBILE_DETAIL_LINK = {
  [MOBILE_DETAIL_PARAM]: MOBILE_DETAIL_VALUE,
} as const;

/** Where the person was when they opened a detail from its list. */
export type MobileDetailOpening = {
  pathname: string;
  /** Path and query of the list entry. */
  listUrl: string;
  /** History position of the list entry; null where the browser does not tell. */
  index: number | null;
};

export type MobileDetailLocation = {
  pathname: string;
  search: string;
  index: number | null;
  /** Path and query of the history entry at a position, when the browser tells. */
  urlAt: (index: number) => string | null;
};

export type ListReturn =
  | { kind: "go"; delta: number }
  | { kind: "replace"; url: string };

export function withoutMobileDetail(pathname: string, search: string) {
  const params = new URLSearchParams(search);
  params.delete(MOBILE_DETAIL_PARAM);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * How "목록" gets back to the list. Opened from the list on this screen: back over every entry
 * added since (a detail can push its own selections), or straight to that list URL when the
 * history cannot be read. Otherwise (a link, a reload, another screen): this screen's list.
 */
export function listReturn(
  opening: MobileDetailOpening | null,
  current: MobileDetailLocation,
): ListReturn {
  if (opening && opening.pathname === current.pathname) {
    if (
      opening.index != null &&
      current.index != null &&
      current.index > opening.index &&
      current.urlAt(opening.index) === opening.listUrl
    )
      return { kind: "go", delta: opening.index - current.index };
    return { kind: "replace", url: opening.listUrl };
  }
  return {
    kind: "replace",
    url: withoutMobileDetail(current.pathname, current.search),
  };
}
