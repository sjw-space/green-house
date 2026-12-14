package com.greenhouse.backend.dashboard.dto;

import java.time.LocalDate;
import java.util.List;

public record DashboardOverviewResponse(
    LocalDate businessDate,
    LocalDate periodFrom,
    LocalDate periodTo,
    List<DashboardAttentionResponse> attention,
    DashboardFarmResponse farm,
    List<DashboardHouseResponse> houses,
    DashboardSalesResponse sales,
    DashboardAuctionResponse auction,
    DashboardWorkResponse work) {}
