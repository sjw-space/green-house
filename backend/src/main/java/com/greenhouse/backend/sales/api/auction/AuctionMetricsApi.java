package com.greenhouse.backend.sales.api.auction;

public interface AuctionMetricsApi {

  /**
   * Current auction lot backlog, using the same conditions as the tracking list filters: waiting
   * quantity sums the remainder of waiting and re-auction waiting lots only.
   */
  Backlog getBacklog();

  public record Backlog(
      long waitingQuantity, long reviewRequiredLotCount, long returnPendingLotCount) {}
}
