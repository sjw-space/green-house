package com.greenhouse.backend.ai.slip.application;

import static com.greenhouse.backend.ai.slip.application.SlipFieldReview.Cause.*;
import static com.greenhouse.backend.ai.slip.application.SlipFieldReview.Field.*;
import static org.assertj.core.api.Assertions.*;

import com.greenhouse.backend.ai.slip.application.SlipCorrection.Rule;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Cause;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Field;
import com.greenhouse.backend.ai.slip.application.SlipModelResult.Bundle;
import com.greenhouse.backend.ai.slip.application.SlipModelResult.Item;
import com.greenhouse.backend.ai.slip.application.SlipModelResult.Mark;
import com.greenhouse.backend.sales.api.document.SalesType;
import java.util.Arrays;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SlipRowCorrectorTest {
  private final SlipReviews reviews = new SlipReviews();
  private SlipRowCorrector corrector;

  private List<SlipRowCorrector.Row> correct(SalesType type, List<Bundle> bundles, Item... items) {
    corrector = new SlipRowCorrector(type, reviews);
    return corrector.correct(
        new SlipModelResult(
            type.name(),
            null,
            null,
            null,
            null,
            List.of(items),
            bundles,
            List.of(),
            90,
            1024,
            1,
            List.of()));
  }

  private SlipRowCorrector.Row direct(Item item) {
    return correct(SalesType.DIRECT, List.of(), item).getFirst();
  }

  private static Item numbers(
      Integer unit, Integer boxes, Integer loose, Integer quantity, Integer price, Long amount) {
    return new Item(
        "품종", null, null, null, unit, boxes, loose, quantity, price, amount, null, null, null);
  }

  private static Item text(String name, String spec, Integer unit, Integer price, Field... ditto) {
    return new Item(
        name, null, null, spec, unit, null, null, 10, price, null, null, List.of(ditto), null);
  }

  private static Item marked(Mark mark, String spec, Integer boxes, Long amount) {
    return new Item(
        "품종", null, null, spec, null, boxes, null, null, null, amount, null, null, mark);
  }

  private Cause cause(Field field, int row) {
    return reviews.list().stream()
        .filter(r -> r.field() == field && r.itemIndex() == row)
        .map(SlipFieldReview::cause)
        .findFirst()
        .orElse(null);
  }

  @ParameterizedTest
  @CsvSource({
    // unit, boxes, loose, quantity, price, amount -> quantity, price, reviewed field
    "15, 2, , , , , 30, , QUANTITY",
    "12, 3, 5, , , , 41, , QUANTITY",
    ", , , , 7500, 450000, 60, 7500, QUANTITY",
    ", , , 3, , 24000, 3, 8000, UNIT_PRICE",
    // two calculations agree: nothing left to confirm
    "15, 2, , , 1000, 30000, 30, 1000, ",
    // zero is a written price, but never a quantity
    ", , , 3, , 0, 3, 0, UNIT_PRICE",
    ", , , , 5000, 0, , 5000, ",
    ", , , , 0, 0, , 0, ",
    // remainders stay blank
    ", , , , 7000, 450000, , 7000, ",
    ", , , 7, , 100000, 7, , ",
    // out of range
    "2147483647, 2, , , , , , , ",
  })
  void fillsOnlyTheBlankThatTheWrittenNumbersDetermine(
      Integer unit,
      Integer boxes,
      Integer loose,
      Integer quantity,
      Integer price,
      Long amount,
      Integer expectedQuantity,
      Integer expectedPrice,
      Field reviewed) {
    var row = direct(numbers(unit, boxes, loose, quantity, price, amount));
    assertThat(row.quantity).isEqualTo(expectedQuantity);
    assertThat(row.unitPrice).isEqualTo(expectedPrice);
    assertThat(reviews.list())
        .extracting(SlipFieldReview::field, SlipFieldReview::cause)
        .containsExactlyElementsOf(
            reviewed == null ? List.of() : List.of(tuple(reviewed, CALCULATED)));
  }

  @Test
  void disagreeingCalculationsLeaveTheBlankAndExplainBoth() {
    var row = direct(numbers(10, 2, null, null, 1000, 25000L));
    assertThat(row.quantity).isNull();
    assertThat(corrector.corrections()).isEmpty();
    assertThat(cause(QUANTITY, 0)).isEqualTo(MISMATCH);
    assertThat(reviews.list().getFirst().reason()).contains("20", "25");
  }

  @Test
  void aShortfallIsNeverExplainedAsLoosePiecesThatWereNotWritten() {
    var row = direct(numbers(12, 3, null, 41, 6000, 246000L));
    assertThat(row.quantity).isEqualTo(41);
    assertThat(cause(QUANTITY, 0)).isEqualTo(MISMATCH);
    var written = new SlipRowCorrectorTest();
    written.direct(numbers(12, 3, 5, 41, 6000, 246000L));
    assertThat(written.reviews.list()).isEmpty();
  }

  @Test
  void auctionSlipsUsePackingButNeverPrices() {
    var rows =
        correct(
            SalesType.AUCTION,
            List.of(),
            numbers(10, 2, null, null, null, null),
            numbers(null, null, null, null, 1000, 20000L),
            numbers(null, null, null, 20, null, 20000L));
    assertThat(rows.get(0).quantity).isEqualTo(20);
    assertThat(rows.get(1).quantity).isNull();
    assertThat(rows.get(2).unitPrice).isNull();
  }

  @Test
  void aBlankUnitIsFilledOnlyWhenSomethingUnreadableIsWrittenThere() {
    assertThat(direct(numbers(null, 2, null, 30, null, null)).unit).isNull();
    reviews.add(UNIT, 0, UNCLEAR, "단위 판독 불가");
    assertThat(direct(numbers(null, 2, null, 30, null, null)).unit).isEqualTo(15);
    assertThat(corrector.corrections())
        .containsExactly(new SlipCorrection(UNIT, 0, null, Rule.CALCULATED, "30 ÷ 2 = 15"));
  }

  @Test
  void dittoMarksCopyTextUnitAndPriceButNotCounts() {
    var rows =
        correct(
            SalesType.DIRECT,
            List.of(),
            text("품종", "3송이", 15, 3000),
            text("〃", "〃~", null, null, UNIT, UNIT_PRICE, BOXES),
            text("다른 품종", "\"", null, null));
    var second = rows.get(1);
    assertThat(second.itemName).isEqualTo("품종");
    assertThat(second.spec).isEqualTo("3송이~");
    assertThat(second.unit).isEqualTo(15);
    assertThat(second.unitPrice).isEqualTo(3000);
    assertThat(second.boxes).isNull();
    assertThat(cause(BOXES, 1)).isEqualTo(DITTO);
    assertThat(rows.get(2).spec).isEqualTo("3송이~");
    // Blank cells are not ditto marks.
    assertThat(rows.get(2).unit).isNull();
    assertThat(rows.get(2).unitPrice).isNull();
    assertThat(corrector.corrections())
        .contains(new SlipCorrection(GRADE, 1, "〃~", Rule.DITTO, "1행 값"));
  }

  @Test
  void dittoMarksDoNotLookPastACancelledOrMissingRow() {
    var cancelled =
        new Item("취소", null, null, "중", 10, 1, null, 10, 1000, null, null, null, Mark.CANCELLED);
    var rows =
        correct(
            SalesType.DIRECT,
            List.of(),
            text("〃", null, null, null),
            text("품종", "대", 5, 500),
            cancelled,
            text("〃", "〃", null, null, UNIT));
    assertThat(rows.get(0).itemName).isNull();
    assertThat(rows.get(3).itemName).isNull();
    assertThat(rows.get(3).spec).isNull();
    assertThat(rows.get(3).unit).isNull();
    for (var field : List.of(ITEM_NAME, GRADE, UNIT)) assertThat(cause(field, 3)).isEqualTo(DITTO);
  }

  @Test
  void separatesBoxCountsAndInchesFromGrades() {
    var rows =
        correct(
            SalesType.DIRECT,
            List.of(),
            marked(null, "2판", null, null),
            marked(null, "2대", null, null),
            marked(null, "2판", 3, null),
            marked(null, "6″", null, null));
    assertThat(rows).extracting(r -> r.spec).containsExactly(null, "2대", "2판", "6\"");
    assertThat(rows).extracting(r -> r.boxes).containsExactly(2, null, 3, null);
    assertThat(cause(GRADE, 2)).isEqualTo(MISMATCH);
  }

  @Test
  void unifiesGradesAfterDittoMarksCopiedThem() {
    var rows =
        correct(
            SalesType.DIRECT,
            List.of(),
            text("가", "-", null, null),
            text("나", "〃", null, null),
            text("다", "2대", null, null),
            text("라", "〃이상", null, null),
            text("마", "(실생)", null, null),
            text("바", "〃", null, null));
    assertThat(rows).extracting(r -> r.spec).containsExactly(null, null, "2대", "2대~", null, null);
    assertThat(rows)
        .extracting(r -> r.traits)
        .containsExactly(List.of(), List.of(), List.of(), List.of(), List.of("실생"), List.of("실생"));
    assertThat(reviews.list()).isEmpty();
    assertThat(corrector.corrections())
        .contains(
            new SlipCorrection(GRADE, 0, "-", Rule.NOTATION, "규격 없음 표시"),
            new SlipCorrection(GRADE, 3, "2대이상", Rule.NOTATION, "규격 표기 통일"),
            new SlipCorrection(GRADE, 4, "(실생)", Rule.NOTATION, "규격 칸의 특성을 메모로 옮김"));
  }

  @Test
  void rowsThatMayNotBelongOnTheSlipStayAndAskAboutTheRow() {
    var rows =
        correct(
            SalesType.DIRECT,
            List.of(),
            marked(Mark.CANCELLED, null, null, 30000L),
            marked(null, null, null, 30000L),
            marked(Mark.SERVICE, null, 1, null),
            marked(null, null, 1, null));
    assertThat(rows).hasSize(4).allMatch(row -> row.quantity == null);
    assertThat(cause(ITEM, 0)).isEqualTo(INCLUSION);
    assertThat(cause(ITEM, 1)).isEqualTo(INCLUSION);
    assertThat(rows.get(2).unitPrice).isZero();
    // One box is not one piece, and a row without prices is not free.
    assertThat(rows.get(3).unitPrice).isNull();
  }

  @ParameterizedTest
  @CsvSource(
      value = {
        "17 | ,,2 | 7,8,2",
        "15 | 7,8 | 7,8",
        "15 | , | 7,8",
        "14 | ,,, | 3,3,4,4",
        "3 | ,, | 1,1,1",
        // written shares above the total, no piece left for an open row, or a wrong sum
        "17 | ,,18 | ,,18",
        "3 | ,,2 | ,,2",
        "15 | 7,7 | 7,7",
      },
      delimiter = '|')
  void splitsASharedQuantityEvenlyWithTheRemainderAtTheEnd(
      int total, String written, String expected) {
    var items =
        quantities(written).stream()
            .map(q -> numbers(null, null, null, q, null, null))
            .toArray(Item[]::new);
    var members = IntStream.range(0, items.length).boxed().toList();
    var rows = correct(SalesType.DIRECT, List.of(new Bundle(members, total, 6000, null)), items);
    assertThat(rows).extracting(row -> row.quantity).isEqualTo(quantities(expected));
    assertThat(rows).allMatch(row -> row.unitPrice == 6000);
    for (int i = 0; i < items.length; i++) assertThat(cause(QUANTITY, i)).isEqualTo(SHARED);
    assertThat(corrector.sharedQuantities())
        .containsExactly(new SlipExtractionResult.SharedQuantity(members, total));
  }

  private static List<Integer> quantities(String text) {
    return Arrays.stream(text.strip().split(",", -1))
        .map(q -> q.isBlank() ? null : Integer.valueOf(q.strip()))
        .toList();
  }

  @Test
  void sharedPricesAreDerivedCheckedAndNeverReplaceAWrittenOne() {
    var rows =
        correct(
            SalesType.DIRECT,
            List.of(new Bundle(List.of(0, 1), 15, null, 90000L)),
            numbers(null, null, null, 12, null, null),
            numbers(null, null, null, 3, 5000, null));
    assertThat(rows).extracting(row -> row.unitPrice).containsExactly(6000, 5000);
    assertThat(cause(UNIT_PRICE, 1)).isEqualTo(MISMATCH);

    var conflicting = new SlipRowCorrectorTest();
    conflicting.correct(
        SalesType.DIRECT,
        List.of(new Bundle(List.of(0, 1), 15, 6000, 95000L)),
        numbers(null, null, null, 12, null, null),
        numbers(null, null, null, 3, null, null));
    assertThat(conflicting.cause(AMOUNT, 0)).isEqualTo(MISMATCH);
  }

  @Test
  void unusableSharedRangesOnlyAskForReview() {
    var one = numbers(null, null, null, null, null, null);
    var overlapping =
        correct(
            SalesType.DIRECT,
            List.of(
                new Bundle(List.of(0, 1), 10, null, null),
                new Bundle(List.of(1, 2), 10, null, null),
                new Bundle(List.of(3), 10, null, null),
                new Bundle(List.of(3, 9), 10, null, null)),
            one,
            one,
            one,
            one);
    assertThat(overlapping).extracting(row -> row.quantity).containsExactly(5, 5, null, null);
    assertThat(cause(QUANTITY, 1)).isEqualTo(SHARED);
    assertThat(cause(QUANTITY, 2)).isEqualTo(SHARED);
    assertThat(cause(QUANTITY, 3)).isNull();
  }

  /** Same columns as {@link #numbers}: quantity, boxes and loose pieces without a written unit. */
  @ParameterizedTest
  @CsvSource({
    "36, 3, , false",
    "36, 5, , true",
    "38, 3, 2, false",
    "38, 3, , true",
    "2, 3, , true",
    "3, 1, 3, true",
    "15, 1, , false",
  })
  void boxesWithoutAUnitMustHoldTheSameNumberOfPieces(
      int quantity, int boxes, Integer loose, boolean marked) {
    for (var type : SalesType.values()) {
      var slip = new SlipRowCorrectorTest();
      var row = slip.correct(type, List.of(), numbers(null, boxes, loose, quantity, null, null));
      assertThat(slip.cause(BOXES, 0)).isEqualTo(marked ? MISMATCH : null);
      assertThat(slip.cause(QUANTITY, 0)).isEqualTo(marked ? MISMATCH : null);
      assertThat(row.getFirst().quantity).isEqualTo(quantity);
      assertThat(row.getFirst().boxes).isEqualTo(boxes);
    }
  }
}
