package com.greenhouse.backend.ai.slip.application;

import static org.assertj.core.api.Assertions.*;

import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Cause;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Field;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi.PriceRange;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SlipPriceCheckTest {
  private static final LocalDate DATE = LocalDate.of(2026, 3, 5);
  private final SlipReviews reviews = new SlipReviews();
  private final List<Collection<Long>> lookups = new ArrayList<>();

  private static PriceRange range(long varietyId, String spec, int low, int high, long count) {
    return new PriceRange(varietyId, SalesSpecGrade.of("속", spec), low, high, count);
  }

  private static SlipExtractionResult.Item item(
      Long varietyId, String spec, Integer price, SlipModelResult.Mark mark) {
    return new SlipExtractionResult.Item(
        "품종", "속", varietyId, "품종", null, spec, null, null, null, 10, price, null, null, null, mark,
        List.of());
  }

  private void check(List<PriceRange> history, SlipExtractionResult.Item... items) {
    new SlipPriceCheck(
            (ids, asOf) -> {
              assertThat(asOf).isEqualTo(DATE);
              lookups.add(ids);
              return history;
            })
        .check(List.of(items), DATE, reviews);
  }

  @ParameterizedTest
  @CsvSource({
    "8000, false",
    "7999, true",
    "10000, false",
    "14400, false",
    "14401, true",
    "1000, true",
    "120000, true",
    "0, true",
  })
  void onlyAPriceFarOutsideThePastRangeIsMarked(int price, boolean marked) {
    check(List.of(range(1, "대", 10_000, 12_000, 3)), item(1L, "대", price, null));
    assertThat(reviews.list()).hasSize(marked ? 1 : 0);
    if (marked)
      assertThat(reviews.list().getFirst())
          .isEqualTo(
              new SlipFieldReview(
                  Field.UNIT_PRICE, 0, "지난 1년 같은 품종·등급 단가 10,000~12,000원과 차이가 큼", Cause.UNUSUAL));
  }

  @Test
  void theSameGradeComesFirstAndTheWholeVarietyIsOnlyAFallback() {
    var history =
        List.of(
            range(1, "대", 10_000, 12_000, 5),
            range(1, "하", 4_000, 4_000, 2),
            range(2, null, 5_000, 5_000, 2));
    check(
        history,
        item(1L, "대", 5_000, null),
        // Two rows of the grade are too few, so every grade of the variety counts.
        item(1L, "하", 5_000, null),
        item(1L, null, 30_000, null),
        // Neither the grade nor the variety has enough rows.
        item(2L, null, 50_000, null),
        item(3L, null, 50_000, null));
    assertThat(reviews.list())
        .extracting(SlipFieldReview::itemIndex, SlipFieldReview::reason)
        .containsExactly(
            tuple(0, "지난 1년 같은 품종·등급 단가 10,000~12,000원과 차이가 큼"),
            tuple(2, "지난 1년 같은 품종 단가 4,000~12,000원과 차이가 큼"));
    assertThat(lookups).hasSize(1);
  }

  @Test
  void rowsWithoutAPriceToCompareAreLeftAlone() {
    check(
        List.of(range(1, null, 5_000, 5_000, 9)),
        item(null, null, 50_000, null),
        item(1L, null, null, null),
        item(1L, null, 0, SlipModelResult.Mark.SERVICE),
        item(1L, null, 50_000, SlipModelResult.Mark.CANCELLED));
    assertThat(reviews.list()).isEmpty();
    assertThat(lookups).isEmpty();
  }
}
