package com.greenhouse.backend.dashboard.dto;

public record DashboardHouseResponse(
    Long houseId,
    Integer houseNumber,
    String houseName,
    Long firstPhysicalBedId,
    long orchidGroupCount,
    long warningGroupCount,
    long abnormalGroupCount) {}
