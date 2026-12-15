package com.greenhouse.backend.sales.auction.domain.matching;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class AuctionRoundWindowTest {

  private static final LocalDate SHIPPED = LocalDate.of(2026, 9, 1);

  @Test
  void endsAtTheLastAllowedRound() {
    var window = AuctionRoundWindow.of(days(2, 4, 6, 8, 10, 12, 14));

    assertThat(window.windowEnd(SHIPPED, 6)).isEqualTo(SHIPPED.plusDays(12));
    assertThat(window.contains(SHIPPED, SHIPPED.plusDays(12), 6)).isTrue();
    assertThat(window.contains(SHIPPED, SHIPPED.plusDays(14), 6)).isFalse();
    assertThat(window.round(SHIPPED, SHIPPED.plusDays(12))).isEqualTo(6);
    assertThat(window.round(SHIPPED, SHIPPED.plusDays(14))).isEqualTo(7);
  }

  @Test
  void endsAtTheAgeLimitWhenRoundsAreSparse() {
    var window = AuctionRoundWindow.of(days(10, 25, 31, 40));

    assertThat(window.windowEnd(SHIPPED, 6)).isEqualTo(SHIPPED.plusDays(30));
    assertThat(window.contains(SHIPPED, SHIPPED.plusDays(25), 6)).isTrue();
    assertThat(window.contains(SHIPPED, SHIPPED.plusDays(31), 6)).isFalse();
  }

  @Test
  void anAuctionHouseWithoutRecordedDaysEndsAtTheAgeLimit() {
    assertThat(AuctionRoundWindow.of(List.of()).windowEnd(SHIPPED, 6))
        .isEqualTo(SHIPPED.plusDays(AuctionLotMatcher.MAX_SHIPMENT_AGE_DAYS));
  }

  @Test
  void theShipmentDayIsNeverARound() {
    var window = AuctionRoundWindow.of(days(0, 1, 2));

    assertThat(window.round(SHIPPED, SHIPPED)).isEqualTo(-1);
    assertThat(window.contains(SHIPPED, SHIPPED, 6)).isFalse();
    assertThat(window.round(SHIPPED, SHIPPED.plusDays(1))).isEqualTo(1);
    assertThat(window.windowEnd(SHIPPED, 2)).isEqualTo(SHIPPED.plusDays(2));
  }

  @Test
  void mergesResultAndConfirmedDaysByDate() {
    var window = AuctionRoundWindow.merged(days(2, 4, 6), days(4, 6, 8));

    assertThat(window.days()).isEqualTo(days(2, 4, 6, 8));
    assertThat(window.windowEnd(SHIPPED, 3)).isEqualTo(SHIPPED.plusDays(6));
  }

  @Test
  void earliestShipmentIsTheInverseOfTheWindow() {
    var window = AuctionRoundWindow.of(days(2, 4, 6, 8, 10, 12, 14, 40));
    for (int max = 1; max <= 7; max++) {
      for (var auction : window.days()) {
        var earliest = window.earliestShipment(auction, max);
        for (int offset = -45; offset <= 45; offset++) {
          var shipped = SHIPPED.plusDays(offset);
          if (!shipped.isBefore(auction)) continue;
          assertThat(window.contains(shipped, auction, max))
              .as("max=%d auction=%s shipped=%s", max, auction, shipped)
              .isEqualTo(!shipped.isBefore(earliest));
        }
      }
    }
  }

  private static List<LocalDate> days(int... offsets) {
    return IntStream.of(offsets).mapToObj(SHIPPED::plusDays).toList();
  }
}
