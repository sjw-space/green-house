package com.greenhouse.backend.sales.auction.domain;

/** Commands the lot currently accepts, so clients need not infer them from its state. */
public enum AuctionLotAction {
  DECIDE_FOLLOW_UP,
  RECORD_ARRIVAL,
  ADJUST_QUANTITY,
  DISMISS_REVIEW
}
