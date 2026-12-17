import type { components } from "@/shared/api/generated/openapi";

export type AuctionHouseSettings = components["schemas"]["HouseSettings"];
export type AuctionHouseSettingsUpdate =
  components["schemas"]["UpdateHouseSettings"];
export type AtMarket = NonNullable<AuctionHouseSettings["atMarket"]>;

export const AT_MARKETS: AtMarket[] = [
  "GOYANG",
  "BUSAN",
  "YANGJAE",
  "EUMSEONG",
];

/** Fax sender numbers and aT market of one auction house as the screen edits them. */
export type HouseLinksDraft = {
  senderNumbers: string[];
  /** "" means no aT market. */
  atMarket: AtMarket | "";
};

/** Unsaved link edits of one house, with the saved values they started from. */
export type HouseLinksEdit = {
  auctionHouseId: number;
  saved: HouseLinksDraft;
  draft: HouseLinksDraft;
};

export function toHouseLinksDraft(
  settings: AuctionHouseSettings,
): HouseLinksDraft {
  return {
    senderNumbers: [...(settings.senderNumbers ?? [])],
    atMarket: settings.atMarket ?? "",
  };
}

export function toHouseLinksUpdate(
  draft: HouseLinksDraft,
): AuctionHouseSettingsUpdate {
  return {
    senderNumbers: draft.senderNumbers
      .map((number) => number.trim())
      .filter(Boolean),
    atMarket: draft.atMarket === "" ? undefined : draft.atMarket,
  };
}

/** Whether saving {@code draft} would change {@code saved}; blank number rows do not count. */
export function houseLinksChanged(
  saved: HouseLinksDraft,
  draft: HouseLinksDraft,
): boolean {
  const before = toHouseLinksUpdate(saved);
  const after = toHouseLinksUpdate(draft);
  return (
    before.atMarket !== after.atMarket ||
    JSON.stringify(before.senderNumbers) !== JSON.stringify(after.senderNumbers)
  );
}

export function changedHouseLinks(
  edits: Record<string, HouseLinksEdit>,
): HouseLinksEdit[] {
  return Object.values(edits).filter((edit) =>
    houseLinksChanged(edit.saved, edit.draft),
  );
}
