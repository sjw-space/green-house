"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { invalidateCollectedAuctionReviews } from "@/features/sales";
import { requestApi } from "@/shared/api/client";
import type {
  AuctionRules,
  AuctionRulesUpdate,
} from "../lib/auctionRulesDraft";
import { settingsQueryKeys } from "./settingsQueryKeys";

const endpoint = "/auction-matching-rules";
const queryKey = settingsQueryKeys.auctionMatchingRules;

export function useAuctionRules(enabled = true) {
  return useQuery({
    queryKey,
    retry: false,
    queryFn: ({ signal }) => requestApi<AuctionRules>(endpoint, { signal }),
    enabled,
  });
}

export function useAuctionMatchingRules() {
  const client = useQueryClient();
  const rules = useAuctionRules();
  const save = useMutation({
    mutationFn: (payload: AuctionRulesUpdate) =>
      requestApi<AuctionRules>(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      client.setQueryData(queryKey, updated);
      void invalidateCollectedAuctionReviews(client);
    },
  });
  return { rules, save };
}
