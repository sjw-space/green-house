package com.greenhouse.backend.farm.variety.repository;

import com.greenhouse.backend.farm.api.variety.VarietyKind;

public record VarietySearchNameProjection(
    Long id, String name, String alias, String genus, boolean active, VarietyKind kind) {}
