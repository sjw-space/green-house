package com.greenhouse.backend.sales.auction.domain;

public enum AuctionLotReviewStatus {
  OPEN,
  /** Closed by a business record such as a follow-up decision or an arrival. */
  RESOLVED,
  /** Closed by an operator without a business record. */
  DISMISSED
}
