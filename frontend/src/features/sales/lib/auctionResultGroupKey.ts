/**
 * Selection key of a group on the auction results screen (`?group=`): its auction date and house,
 * empty when the results have none.
 */
export function auctionResultGroupKey(group: {
  auctionDate?: string | null;
  auctionHouseId?: number | null;
}) {
  return JSON.stringify([group.auctionDate ?? "", group.auctionHouseId ?? ""]);
}

/** The date and house of a group key; null when the value is not one. */
export function parseAuctionResultGroupKey(value: string | null) {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length !== 2) return null;
    const [date, house] = parsed;
    if (
      date !== "" &&
      !(typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date))
    )
      return null;
    if (house !== "" && !(Number.isSafeInteger(house) && house > 0))
      return null;
    return {
      auctionDate: date === "" ? null : (date as string),
      auctionHouseId: house === "" ? null : (house as number),
    };
  } catch {
    return null;
  }
}

/**
 * The group the results screen shows: the requested one when the list page holds it or the direct
 * lookup found it, the first listed one otherwise. Undefined while a requested group is still
 * being looked up, so another group does not flash in first.
 */
export function selectAuctionResultGroup<
  G extends {
    auctionDate?: string | null;
    auctionHouseId?: number | null;
  },
>(state: {
  items: G[];
  requested: string | null;
  listLoaded: boolean;
  direct: { data?: G; settled: boolean };
}): G | undefined {
  const listed = state.items.find(
    (item) => auctionResultGroupKey(item) === state.requested,
  );
  if (listed) return listed;
  if (parseAuctionResultGroupKey(state.requested)) {
    if (!state.listLoaded) return undefined;
    if (state.direct.data) return state.direct.data;
    if (!state.direct.settled) return undefined;
  }
  return state.items[0];
}

/**
 * The list page to move to so a group opened by its key is listed and selected, or null to stay.
 * Only the unfiltered list has a known position; filtered lists keep their page.
 */
export function requestedGroupPage(state: {
  listed: boolean;
  filtered: boolean;
  position: number | undefined;
  size: number;
  page: number;
}): number | null {
  if (state.listed || state.filtered || state.position === undefined)
    return null;
  const target = Math.floor(state.position / state.size);
  return target === state.page ? null : target;
}
