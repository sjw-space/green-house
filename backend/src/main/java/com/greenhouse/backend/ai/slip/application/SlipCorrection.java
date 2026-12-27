package com.greenhouse.backend.ai.slip.application;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "AiSlipCorrection", description = "서버가 판독 원문과 다르게 제안한 값의 근거")
public record SlipCorrection(
    SlipFieldReview.Field field,
    Integer itemIndex,
    @Schema(nullable = true, description = "사진에서 읽은 값. 비어 있던 칸이면 null") String rawValue,
    Rule rule,
    @Schema(description = "계산식이나 참조한 행") String basis) {
  public enum Rule {
    /** Filled from the other numbers of the row. */
    CALCULATED,
    /** Copied from the row above because of a ditto mark. */
    DITTO,
    /** Same meaning in another notation or column. */
    NOTATION,
    /** Taken from a calculation shared by several items. */
    SHARED
  }
}
