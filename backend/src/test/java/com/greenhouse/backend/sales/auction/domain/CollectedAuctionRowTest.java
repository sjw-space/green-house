package com.greenhouse.backend.sales.auction.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class CollectedAuctionRowTest {
  private static final CollectedAuctionRow ENTERED = row("미니 퍼플", "2", 20L, 6000L, 120_000L);

  @Test
  void aSheetWithTheSameValuesDoesNotContradictWhatWasEntered() {
    assertThat(ENTERED.contradictedBy(row("미니퍼플", "2송이", 20L, 6000L, 120_000L), null)).isFalse();
    // Sheets that print the variety apart from the item, or with the grade behind it.
    assertThat(ENTERED.contradictedBy(row("카틀레야", "2", 20L, 6000L, 120_000L), "미니퍼플")).isFalse();
    assertThat(ENTERED.contradictedBy(row("미니퍼플/2", null, 20L, 6000L, 120_000L), null)).isFalse();
  }

  @Test
  void anotherValueContradictsWhatWasEntered() {
    assertThat(ENTERED.contradictedBy(row("미니퍼플", "2", 21L, 6000L, 126_000L), null)).isTrue();
    assertThat(ENTERED.contradictedBy(row("미니퍼플", "2", 20L, 6500L, 130_000L), null)).isTrue();
    assertThat(ENTERED.contradictedBy(row("미니퍼플", "3", 20L, 6000L, 120_000L), null)).isTrue();
    assertThat(ENTERED.contradictedBy(row("카틀레야", "2", 20L, 6000L, 120_000L), "하늘별")).isTrue();
  }

  @Test
  void aCellThatWasNotReadSaysNothing() {
    assertThat(ENTERED.contradictedBy(row(null, null, null, 6000L, 120_000L), null)).isFalse();
    assertThat(
            ENTERED.contradictedBy(
                row("미니퍼플", "2", 28L, 6000L, 120_000L, "quantity", "itemName"), null))
        .isFalse();
  }

  private static CollectedAuctionRow row(
      String name, String grade, Long quantity, Long unitPrice, Long amount, String... review) {
    return new CollectedAuctionRow(
        LocalDate.of(2026, 6, 21),
        null,
        null,
        null,
        "10-1",
        name,
        grade,
        null,
        quantity,
        unitPrice,
        amount,
        List.of(review),
        List.of());
  }
}
