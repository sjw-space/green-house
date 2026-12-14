package com.greenhouse.backend.farm.orchid.repository;

public record OrchidGroupHouseStatusRow(
    Long houseId, String status, Long groupCount, Long quantity) {}
