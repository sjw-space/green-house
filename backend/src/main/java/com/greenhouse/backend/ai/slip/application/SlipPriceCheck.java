package com.greenhouse.backend.ai.slip.application;

import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Cause;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Field;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi.PriceRange;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

/**
 * Asks for a second look at a unit price far from what the farm charged before. A price and an
 * amount misread together still multiply correctly, so arithmetic alone cannot catch them. The
 * value itself is never changed.
 */
final class SlipPriceCheck {
  /** Fewer rows than this say too little about the usual price. */
  private static final int MIN_ROWS = 3;

  /** How far, in percent, a price may lie outside the past range before it is marked. */
  private static final int MARGIN = 20;

  private final DirectPriceHistoryApi history;

  SlipPriceCheck(DirectPriceHistoryApi history) {
    this.history = history;
  }

  void check(List<SlipExtractionResult.Item> items, LocalDate saleDate, SlipReviews reviews) {
    var varietyIds =
        items.stream()
            .filter(SlipPriceCheck::priced)
            .map(SlipExtractionResult.Item::varietyId)
            .distinct()
            .toList();
    if (varietyIds.isEmpty()) return;
    var ranges = history.rangesInYearUntil(varietyIds, saleDate);
    for (int i = 0; i < items.size(); i++) {
      var item = items.get(i);
      if (!priced(item)) continue;
      var ofVariety =
          ranges.stream().filter(r -> Objects.equals(r.varietyId(), item.varietyId())).toList();
      var spec = SalesSpecGrade.of(item.genus(), item.spec());
      var usual =
          ofVariety.stream()
              .filter(r -> r.spec().equals(spec) && r.count() >= MIN_ROWS)
              .findFirst()
              .orElse(null);
      String scope = "같은 품종·등급";
      if (usual == null) {
        usual = ofVariety.stream().reduce(PriceRange::merge).orElse(null);
        scope = "같은 품종";
      }
      if (usual == null || usual.count() < MIN_ROWS || near(usual, item.unitPrice())) continue;
      reviews.add(
          Field.UNIT_PRICE,
          i,
          Cause.UNUSUAL,
          "지난 1년 %s 단가 %s원과 차이가 큼".formatted(scope, text(usual)));
    }
  }

  private static boolean priced(SlipExtractionResult.Item item) {
    return item.varietyId() != null && item.unitPrice() != null && item.mark() == null;
  }

  private static boolean near(PriceRange range, int price) {
    return price * 100L >= range.lowest() * (100L - MARGIN)
        && price * 100L <= range.highest() * (100L + MARGIN);
  }

  private static String text(PriceRange range) {
    return range.lowest() == range.highest()
        ? "%,d".formatted(range.lowest())
        : "%,d~%,d".formatted(range.lowest(), range.highest());
  }
}
