package com.greenhouse.backend.farm.variety.web.dto;

import java.util.List;

/**
 * @param varieties active cultivars
 * @param slipVarieties entries used on slips that name no single cultivar
 */
public record VarietyGeneraResponse(
    List<String> genera,
    List<VarietyNameResponse> varieties,
    List<VarietyNameResponse> slipVarieties) {}
