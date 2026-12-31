package com.greenhouse.backend.farm.variety.web.dto;

import com.greenhouse.backend.farm.api.variety.VarietyKind;
import io.swagger.v3.oas.annotations.media.Schema;

/** What a slip line can be called when it cannot name one cultivar. */
public record SlipVarietyResponse(
    @Schema(nullable = true, description = "아직 쓴 적이 없으면 null. 고르면 POST로 id를 받는다.") Long id,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String genus,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String name,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) VarietyKind kind) {}
