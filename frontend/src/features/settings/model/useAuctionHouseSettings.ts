"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { requestApi } from "@/shared/api/client";
import type { components } from "@/shared/api/generated/openapi";
import { settingsQueryKeys } from "./settingsQueryKeys";

export type AuctionHouseSettings = components["schemas"]["HouseSettings"];
export type AuctionHouseSettingsUpdate =
  components["schemas"]["UpdateHouseSettings"];
export type AtMarket = NonNullable<AuctionHouseSettings["atMarket"]>;

export function useAuctionHouseSettings(auctionHouseId: number) {
  const client = useQueryClient();
  const queryKey = settingsQueryKeys.auctionHouse(auctionHouseId);
  const endpoint = `/auction-house-settings/${auctionHouseId}`;
  const settings = useQuery({
    queryKey,
    retry: false,
    queryFn: ({ signal }) =>
      requestApi<AuctionHouseSettings>(endpoint, { signal }),
  });
  const save = useMutation({
    mutationFn: (payload: AuctionHouseSettingsUpdate) =>
      requestApi<AuctionHouseSettings>(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => client.setQueryData(queryKey, updated),
  });
  return { settings, save };
}
