package com.greenhouse.backend.sales.auction.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRound;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRoundOutcome;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class AuctionRoundPolicyTest {
  private static final LocalDate DAY = LocalDate.of(2026, 3, 2);
  private static final LocalDateTime AT = LocalDateTime.of(2026, 3, 20, 0, 0);

  @Test
  void readsOutcomeFromQuantitiesInAuctionOrder() {
    // The sheet of the first day listed only the sale, so its attempt status is SOLD.
    var lot = lot(10);
    lot.recordCollectedResult(DAY, 4, 100, null, null, AT);
    lot.recordCollectedResult(DAY.plusDays(2), 6, 0, null, null, AT);
    lot.recordCollectedResult(DAY.plusDays(4), 2, 50, null, null, AT);
    lot.recordCollectedResult(DAY.plusDays(4), 4, 70, null, null, AT);

    assertThat(AuctionRoundPolicy.rounds(10, lot.getAttempts().reversed()))
        .containsExactly(
            new AuctionRound(DAY, AuctionRoundOutcome.PARTIALLY_SOLD, 4, 400),
            new AuctionRound(DAY.plusDays(2), AuctionRoundOutcome.FAILED, 0, 0),
            new AuctionRound(DAY.plusDays(4), AuctionRoundOutcome.SOLD_OUT, 6, 380));
  }

  @Test
  void keepsUnconfirmedInferencesApartAndDropsCancelledOnes() {
    var confirmed = lot(10);
    confirmed.inferRoundFailure(DAY, 10);
    assertThat(outcomes(confirmed)).containsExactly(AuctionRoundOutcome.FAILURE_UNCONFIRMED);

    var line = confirmed.getAttempts().getFirst().getResultLines().getFirst();
    line.confirmInferredFailure(10, AT, "tester");
    assertThat(outcomes(confirmed)).containsExactly(AuctionRoundOutcome.FAILED);

    var cancelled = lot(10);
    cancelled.inferRoundFailure(DAY, 10);
    cancelled
        .getAttempts()
        .getFirst()
        .getResultLines()
        .getFirst()
        .dismissInferredFailure(10, AT, "tester");
    cancelled.recordCollectedResult(DAY.plusDays(2), 10, 100, null, null, AT);
    assertThat(outcomes(cancelled)).containsExactly(AuctionRoundOutcome.SOLD_OUT);
  }

  private static List<AuctionRoundOutcome> outcomes(AuctionShipmentLot lot) {
    return AuctionRoundPolicy.rounds(lot.getShippedQuantity(), lot.getAttempts()).stream()
        .map(AuctionRound::outcome)
        .toList();
  }

  private static AuctionShipmentLot lot(int quantity) {
    var shipment = new AuctionShipment(DAY.minusDays(1), 1L, PartnerType.AUCTION_HOUSE);
    var lot = new AuctionShipmentLot("item", "variety", "상", 1, quantity);
    shipment.addLot(lot);
    return lot;
  }
}
