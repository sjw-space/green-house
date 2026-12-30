package com.greenhouse.backend.farm.variety.web.dto;

import java.util.List;

/**
 * @param varieties the two varieties in the order they were asked for
 * @param genusDiffers merging them needs {@code genusMismatchConfirmed}
 */
public record VarietyMergePreviewResponse(List<VarietyMergeSide> varieties, boolean genusDiffers) {

  /**
   * @param orchidGroupCount groups that have plants
   * @param keepable false when it is inactive and the other is active
   */
  public record VarietyMergeSide(
      Long id,
      String code,
      String genus,
      String name,
      String defaultPotSize,
      boolean active,
      long orchidGroupCount,
      long quantity,
      long salesItemCount,
      long inboundRecordCount,
      boolean keepable) {}
}
