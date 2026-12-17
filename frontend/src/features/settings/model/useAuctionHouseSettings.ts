"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { requestApi } from "@/shared/api/client";
import type {
  AuctionHouseSettings,
  AuctionHouseSettingsUpdate,
} from "../lib/auctionHouseLinksDraft";
import { settingsQueryKeys } from "./settingsQueryKeys";

const endpoint = (auctionHouseId: number) =>
  `/auction-house-settings/${auctionHouseId}`;

/** Fax sender numbers and aT market of one auction house; idle without a house. */
export function useAuctionHouseSettings(auctionHouseId: number | null) {
  return useQuery({
    queryKey: settingsQueryKeys.auctionHouse(auctionHouseId ?? 0),
    enabled: auctionHouseId != null,
    retry: false,
    queryFn: ({ signal }) =>
      requestApi<AuctionHouseSettings>(endpoint(auctionHouseId ?? 0), {
        signal,
      }),
  });
}

export function useSaveAuctionHouseSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      auctionHouseId,
      payload,
    }: {
      auctionHouseId: number;
      payload: AuctionHouseSettingsUpdate;
    }) =>
      requestApi<AuctionHouseSettings>(endpoint(auctionHouseId), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated, { auctionHouseId }) =>
      client.setQueryData(
        settingsQueryKeys.auctionHouse(auctionHouseId),
        updated,
      ),
  });
}
