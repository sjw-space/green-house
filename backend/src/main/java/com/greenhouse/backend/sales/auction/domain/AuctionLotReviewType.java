package com.greenhouse.backend.sales.auction.domain;

import java.util.Set;

/** What a lot review item asks an operator to check (ADR-005 3.3). */
public enum AuctionLotReviewType {
  /** Recorded results exceed the shipped quantity. */
  QUANTITY_MISMATCH,
  /** A result line was recorded with a review inspection status. */
  RESULT_INSPECTION,
  /** A return was inferred and not yet decided or confirmed by an arrival. */
  INFERRED_RETURN,
  /** The auction window ended while a remainder stayed at the auction house (ADR-005 3.6). */
  WINDOW_EXPIRED,
  /** An operator marked the lot for review. */
  MANUAL_REVIEW;

  private static final Set<AuctionLotReviewType> LOT_PROCEEDS_BLOCKERS =
      Set.of(QUANTITY_MISMATCH, MANUAL_REVIEW);

  /**
   * Whether an open item blocks confirming proceeds for every result of its lot. Other types block
   * only the result line they are linked to.
   */
  public boolean blocksLotProceeds() {
    return LOT_PROCEEDS_BLOCKERS.contains(this);
  }

  public static Set<AuctionLotReviewType> lotProceedsBlockers() {
    return LOT_PROCEEDS_BLOCKERS;
  }
}
