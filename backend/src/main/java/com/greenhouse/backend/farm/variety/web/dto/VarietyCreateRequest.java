package com.greenhouse.backend.farm.variety.web.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record VarietyCreateRequest(
    @NotBlank @Size(max = 100) String genus,
    @Schema(nullable = true, description = "unnamed가 true이면 쓰지 않는다.") @Size(max = 150) String name,
    @Schema(nullable = true, description = "아직 이름이 없는 품종. 이름 대신 번호를 매긴다.") Boolean unnamed,
    @Size(max = 500) String alias,
    @Size(max = 50) String defaultPotSize,
    @Pattern(regexp = "^#[0-9A-Fa-f]{6}$", message = "색상은 #RRGGBB 형식이어야 합니다.") String color,
    @Size(max = 2000) String description,
    @Size(max = 2000) String memo) {}
