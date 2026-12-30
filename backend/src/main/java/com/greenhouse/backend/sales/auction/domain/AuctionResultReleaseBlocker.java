package com.greenhouse.backend.sales.auction.domain;

/** What must be undone before a collected auction result can be released from its lots. */
public enum AuctionResultReleaseBlocker {
  /** A valid farm arrival counts the remainder the result left. */
  RETURN_ARRIVAL,
  /** The remainder was decided to return to the farm. */
  FARM_RETURN_DECIDED,
  /** The remainder was disposed of by the auction house; this decision cannot be changed. */
  DISPOSAL_DECIDED,
  /** The result is part of auction proceeds. */
  PROCEEDS_LINKED
}
