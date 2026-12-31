package com.greenhouse.backend.farm.variety.web.dto;

import com.greenhouse.backend.farm.api.variety.VarietyKind;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SlipVarietyRequest(
    @NotBlank @Size(max = 100) String genus, @NotNull VarietyKind kind) {}
