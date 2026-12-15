package com.greenhouse.backend.dashboard.dto;

public record DashboardAuctionResponse(
    long waitingQuantity, long reviewRequiredLotCount, long returnPendingLotCount) {}
