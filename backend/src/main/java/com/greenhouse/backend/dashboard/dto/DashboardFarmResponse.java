package com.greenhouse.backend.dashboard.dto;

public record DashboardFarmResponse(
    long houseCount,
    long physicalBedCount,
    long bedZoneCount,
    long orchidGroupCount,
    long totalQuantity,
    long normalGroupCount,
    long warningGroupCount,
    long abnormalGroupCount) {}
