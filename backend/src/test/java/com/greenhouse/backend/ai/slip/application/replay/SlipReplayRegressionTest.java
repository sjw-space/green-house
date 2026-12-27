package com.greenhouse.backend.ai.slip.application.replay;

import static org.assertj.core.api.Assertions.*;

import com.greenhouse.backend.ai.slip.application.replay.SlipReplayEvaluation.Cell;
import java.io.IOException;
import java.util.List;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/** Fixed, made-up slips. Real readings are scored with the {@code slipReplay} Gradle task. */
class SlipReplayRegressionTest {
  private static SlipReplayData data;
  private static SlipReplayEvaluation evaluation;

  @BeforeAll
  static void replay() throws IOException {
    try (var fixture =
        SlipReplayRegressionTest.class.getResourceAsStream("/slip-replay/anonymized-cases.json")) {
      data = SlipReplayData.load(fixture);
    }
    evaluation = SlipReplayEvaluation.of(data);
  }

  @Test
  void serverRulesNeverBreakAValueThatWasReadCorrectly() {
    assertThat(evaluation.cells())
        .filteredOn(cell -> cell.readingMatches() && !cell.outputMatches())
        .isEmpty();
  }

  @Test
  void everyRemainingDifferenceIsKnownAndMarkedForReview() {
    assertThat(evaluation.cells())
        .filteredOn(cell -> !cell.outputMatches())
        .extracting(Cell::slipId, Cell::item, Cell::field, Cell::reviewed)
        .containsExactlyInAnyOrder(
            tuple("cancelled-row", null, SlipReplayField.ITEM_COUNT, false),
            tuple("amount-only-row", null, SlipReplayField.ITEM_COUNT, false),
            tuple("service-row", 1, SlipReplayField.QUANTITY, true),
            tuple("service-row", 1, SlipReplayField.AMOUNT, false),
            tuple("overwritten-date", null, SlipReplayField.SALE_DATE, true),
            tuple("conflict", 0, SlipReplayField.QUANTITY, true),
            tuple("conflict", 1, SlipReplayField.QUANTITY, true),
            tuple("conflict", 1, SlipReplayField.AMOUNT, false),
            // A number without its prefix and a similar spelling are offered, never linked.
            tuple("names", 2, SlipReplayField.ITEM_NAME, true),
            tuple("names", 2, SlipReplayField.VARIETY, true),
            tuple("names", 3, SlipReplayField.ITEM_NAME, true),
            tuple("names", 3, SlipReplayField.VARIETY, true));
  }

  @Test
  void sharedQuantitiesKeepTheirTotalAndAlwaysAskForReview() {
    assertThat(evaluation.bundles())
        .hasSize(2)
        .allMatch(bundle -> bundle.divided() && bundle.totalKept() && bundle.reviewed());
  }

  @Test
  void aSlipWithoutAReadingCountsAsFailedInsteadOfLeavingTheScore() {
    var missing =
        new SlipReplayData(
            data.truth(),
            new SlipReplayData.Readings(SlipReplayData.Mode.REREAD, "없음", List.of()),
            data.catalog());
    var scored = SlipReplayEvaluation.of(missing);
    assertThat(SlipReplayEvaluation.slips(scored.cells(), Cell::outputMatches))
        .isEqualTo(new SlipReplayEvaluation.Score(0, data.truth().slips().size()));
    assertThat(SlipReplayReport.of(missing.readings(), scored, evaluation.cells()))
        .contains("같은 사진 재판독", "이전 실행보다 나빠진 항목");
  }
}
