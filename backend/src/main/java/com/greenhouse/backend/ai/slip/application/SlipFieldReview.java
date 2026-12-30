package com.greenhouse.backend.ai.slip.application;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;

@Schema(name = "AiSlipFieldReview")
public record SlipFieldReview(
    @NotNull Field field,
    @Schema(nullable = true, description = "품목은 0부터 시작하는 행 번호, 전표 기본 정보는 null") @Min(0) @Max(99)
        Integer itemIndex,
    @NotBlank @Size(max = 200) String reason,
    @Schema(description = "확인이 필요한 원인. 같은 행에서 원인이 같은 표시는 한 번에 확인할 수 있다.") Cause cause) {
  public SlipFieldReview {
    cause = cause == null ? Cause.UNCLEAR : cause;
  }

  public enum Field {
    SALE_DATE(false),
    PARTNER(false),
    SALES_TYPE(false),
    SLIP_MEMO(false),
    /** The row itself: whether it belongs on the slip. */
    ITEM(true),
    ITEM_NAME(true),
    GENUS(true),
    GRADE(true),
    UNIT(true),
    BOXES(true),
    QUANTITY(true),
    UNIT_PRICE(true),
    AMOUNT(true),
    ITEM_MEMO(true);

    private final boolean itemField;

    Field(boolean itemField) {
      this.itemField = itemField;
    }

    public boolean itemField() {
      return itemField;
    }
  }

  /** Declared from weakest to strongest: when two causes meet on one field the later one stays. */
  public enum Cause {
    /** The model could not read the field with certainty. */
    UNCLEAR,
    /** Nothing was read or matched and the user has to fill it in. */
    MISSING,
    /** The server filled a blank from other numbers of the row. */
    CALCULATED,
    /** A "same as above" mark has no usable value above it. */
    DITTO,
    /** Readable, but far from the farm's own past records. */
    UNUSUAL,
    /** Written numbers of one calculation disagree. */
    MISMATCH,
    /** Several items share one written quantity, price or amount. */
    SHARED,
    /** The row may not belong on the slip. */
    INCLUSION,
    /** Written over or corrected by hand. Always confirmed by a person. */
    OVERWRITTEN
  }
}
