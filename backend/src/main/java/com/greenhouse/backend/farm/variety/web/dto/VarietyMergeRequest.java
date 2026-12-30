package com.greenhouse.backend.farm.variety.web.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * @param mergedVarietyId the variety that goes away
 * @param genusMismatchConfirmed the person checked that two varieties of different genera are one
 */
public record VarietyMergeRequest(
    @NotNull @Positive Long mergedVarietyId,
    @Size(max = 200) String reason,
    Boolean genusMismatchConfirmed) {}
