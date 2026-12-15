package com.greenhouse.backend.sales.auction.domain;

/** The business record that closed a review item. */
public enum AuctionLotReviewResolution {
  RESULT,
  FOLLOW_UP_DECISION,
  ACTUAL_ARRIVAL,
  RETURN_CONFIRMATION,
  QUANTITY_ADJUSTMENT,
  STATUS_CHANGE,
  MIGRATION
}
