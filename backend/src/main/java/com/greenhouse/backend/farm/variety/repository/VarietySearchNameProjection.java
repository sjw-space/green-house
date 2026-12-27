package com.greenhouse.backend.farm.variety.repository;

public record VarietySearchNameProjection(
    Long id, String name, String alias, String genus, boolean active) {}
