export const settingsQueryKeys = {
  all: ["settings"] as const,
  workTypes: {
    all: ["settings", "work-types"] as const,
    list: ["settings", "work-types", "list"] as const,
    metadata: ["settings", "work-types", "metadata"] as const,
  },
  auctionMatchingRules: ["settings", "auction-matching-rules"] as const,
};
