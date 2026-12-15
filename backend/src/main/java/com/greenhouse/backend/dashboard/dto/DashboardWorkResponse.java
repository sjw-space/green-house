package com.greenhouse.backend.dashboard.dto;

import java.time.LocalDate;
import java.util.List;

public record DashboardWorkResponse(
    long inProgressCount,
    long plannedCount,
    LocalDate latestCompletedWorkDate,
    List<DashboardWorkOperationResponse> recentOperations) {}
