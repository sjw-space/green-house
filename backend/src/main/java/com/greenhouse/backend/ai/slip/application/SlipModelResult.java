package com.greenhouse.backend.ai.slip.application;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

/** What the model read from one photo. Values are kept as written; the server derives the rest. */
public record SlipModelResult(
    @Pattern(regexp = "DIRECT|AUCTION") String salesType,
    @Size(max = 10) String saleDate,
    @Size(max = 200) String partnerName,
    @Positive Long partnerId,
    @Size(max = 1000) String memo,
    @NotNull @Size(max = 100) List<@Valid Item> items,
    @Size(max = 50) List<@NotNull @Valid Bundle> bundles,
    @NotNull @Size(max = 30) List<@NotNull @Size(max = 500) String> warnings,
    @NotNull @Min(0) @Max(100) Integer confidence,
    @Min(1) @Max(2048) Integer imageLongEdge,
    @Min(1) @Max(2) Integer attempts,
    @NotNull @Size(max = 1004) List<@NotNull @Valid SlipFieldReview> reviewFields) {
  public SlipModelResult {
    bundles = bundles == null ? List.of() : bundles;
  }

  /**
   * @param looseQuantity pieces written in addition to unit × boxes
   * @param dittoFields number columns that hold a "same as above" mark instead of a number
   */
  public record Item(
      @Size(max = 150) String itemName,
      @Size(max = 100) String genus,
      @Positive Long varietyId,
      @Size(max = 100) String spec,
      @Min(1) Integer unit,
      @Min(1) Integer boxes,
      @Min(1) Integer looseQuantity,
      @Min(1) Integer quantity,
      @Min(0) Integer unitPrice,
      @Min(0) Long amount,
      @Size(max = 1000) String memo,
      @Size(max = 5) List<SlipFieldReview.@NotNull Field> dittoFields,
      Mark mark) {
    public Item {
      dittoFields = dittoFields == null ? List.of() : dittoFields;
    }
  }

  public enum Mark {
    /** The whole row is struck out or marked as excluded. */
    CANCELLED,
    /** The row says it was given for free. A bare horizontal line does not. */
    SERVICE
  }

  /** One written calculation that covers several items, such as A(7) + B(8) = 15 × 6,000. */
  public record Bundle(
      @NotNull @Size(min = 1, max = 100) List<@NotNull @Min(0) @Max(99) Integer> itemIndexes,
      @Min(1) Integer quantity,
      @Min(0) Integer unitPrice,
      @Min(0) Long amount) {}
}
