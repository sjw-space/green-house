package com.greenhouse.backend.sales.document.domain;

import io.swagger.v3.oas.annotations.media.Schema;

/** One corrected value, or an item added to or taken off the slip. Values are kept as text. */
public record SalesSlipCorrectionChange(
    Kind kind,
    @Schema(nullable = true, description = "전표 자체의 값(판매일·메모)이면 null") Long itemId,
    @Schema(nullable = true, description = "정정 전 품종명. 추가한 품목은 추가한 이름") String itemName,
    @Schema(nullable = true) String spec,
    Field field,
    @Schema(nullable = true) String before,
    @Schema(nullable = true) String after) {

  @Schema(name = "SalesSlipCorrectionChangeKind")
  public enum Kind {
    CHANGED,
    /** The item was added; {@code after} is its quantity. */
    ADDED,
    /** The item was taken off; {@code before} is its quantity. */
    REMOVED
  }

  @Schema(name = "SalesSlipCorrectionField")
  public enum Field {
    SALE_DATE,
    SLIP_MEMO,
    VARIETY,
    SPEC,
    UNIT,
    BOXES,
    QUANTITY,
    UNIT_PRICE,
    ITEM_MEMO
  }
}
