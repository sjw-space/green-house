package com.greenhouse.backend.ai.slip.application.replay;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview;

/** Compared fields, with the review mark that covers each of them on the entry screen. */
public enum SlipReplayField {
  @JsonProperty("salesType")
  SALES_TYPE(SlipFieldReview.Field.SALES_TYPE),
  @JsonProperty("saleDate")
  SALE_DATE(SlipFieldReview.Field.SALE_DATE),
  @JsonProperty("partnerId")
  PARTNER(SlipFieldReview.Field.PARTNER),
  @JsonProperty("itemCount")
  ITEM_COUNT(null),
  @JsonProperty("itemName")
  ITEM_NAME(SlipFieldReview.Field.ITEM_NAME),
  @JsonProperty("varietyId")
  VARIETY(SlipFieldReview.Field.ITEM_NAME),
  @JsonProperty("spec")
  SPEC(SlipFieldReview.Field.GRADE),
  @JsonProperty("unit")
  UNIT(SlipFieldReview.Field.UNIT),
  @JsonProperty("boxes")
  BOXES(SlipFieldReview.Field.BOXES),
  @JsonProperty("quantity")
  QUANTITY(SlipFieldReview.Field.QUANTITY),
  @JsonProperty("unitPrice")
  UNIT_PRICE(SlipFieldReview.Field.UNIT_PRICE),
  @JsonProperty("amount")
  AMOUNT(SlipFieldReview.Field.AMOUNT);

  final SlipFieldReview.Field review;

  SlipReplayField(SlipFieldReview.Field review) {
    this.review = review;
  }
}
