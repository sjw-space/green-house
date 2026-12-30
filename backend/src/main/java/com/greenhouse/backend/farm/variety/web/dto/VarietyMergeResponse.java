package com.greenhouse.backend.farm.variety.web.dto;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.farm.variety.domain.VarietyMerge;
import java.time.LocalDateTime;

/**
 * @param keptName name of the kept variety at the time
 * @param orchidGroupCount moved groups that had plants
 */
public record VarietyMergeResponse(
    Long id,
    String keptName,
    String mergedCode,
    String mergedGenus,
    String mergedName,
    int orchidGroupCount,
    int salesItemCount,
    int inboundRecordCount,
    String reason,
    String mergedBy,
    LocalDateTime mergedAt) {
  public static VarietyMergeResponse from(VarietyMerge merge) {
    return new VarietyMergeResponse(
        merge.getId(),
        merge.getKeptName(),
        merge.getMergedCode(),
        merge.getMergedGenus(),
        merge.getMergedName(),
        merge.getOrchidGroupCount(),
        merge.getSalesItemCount(),
        merge.getInboundRecordCount(),
        merge.getReason(),
        merge.getMergedBy(),
        TimeConfig.toFarmTime(merge.getMergedAt()));
  }
}
