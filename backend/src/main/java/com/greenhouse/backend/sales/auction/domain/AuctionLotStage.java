package com.greenhouse.backend.sales.auction.domain;

/**
 * Progress stage of a shipment lot, derived from its quantities, results and follow-up decision
 * (ADR-005 3.2). It is computed, never stored or set; a cancelled shipment slip deletes its lots.
 */
public enum AuctionLotStage {
  /** Remainder at the market and no auction result yet. */
  AWAITING_AUCTION,
  /** Remainder at the market after a result, with no decision or a re-auction decision. */
  REAUCTION_WAITING,
  /** Remainder decided to return to the farm and not yet arrived. */
  RETURN_PENDING,
  /** No remainder: sold, arrived at the farm or disposed of by the market. */
  CLOSED
}
