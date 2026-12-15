package com.greenhouse.backend.sales.auction.repository;

public record AuctionBacklogRow(
    long waitingQuantity, long reviewRequiredLotCount, long returnPendingLotCount) {}
