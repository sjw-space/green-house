package com.greenhouse.backend.sales.auction.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;

class AuctionShipmentCorrectionTest {
  private static final LocalDate DAY = LocalDate.of(2026, 6, 20);
  private static final LocalDateTime AT = DAY.plusDays(10).atStartOfDay();

  @Test
  void theDifferenceGoesToTheRemainder() {
    var lot = shipped(100);
    sale(lot, 1, 92);

    lot.correctShippedQuantity(112, false, "operator", "오기", AT);

    assertThat(lot.getSoldQuantity()).isEqualTo(92);
    assertThat(lot.getWaitingQuantity()).isEqualTo(20);
    assertThat(lot.getStatusHistory())
        .last()
        .satisfies(
            change -> {
              assertThat(change.getReason()).isEqualTo("출하 수량 정정");
              assertThat(change.getMemo()).isEqualTo("오기");
              assertThat(change.getPreviousWaitingQuantity()).isEqualTo(8);
              assertThat(change.getNewWaitingQuantity()).isEqualTo(20);
            });
  }

  @Test
  void recordedSalesAndFailuresOfEachRoundStillFit() {
    var lot = shipped(100);
    sale(lot, 1, 20);
    lot.recordCollectedResult(DAY.plusDays(1), 70, 0, "A", null, AT);
    sale(lot, 3, 30);

    // 20 sold and 70 unsold on the first day; later sales come out of those 70.
    assertThat(lot.minimumShippedQuantity()).isEqualTo(90);
    lot.correctShippedQuantity(90, false, null, null, AT);
    assertThat(lot.getWaitingQuantity()).isEqualTo(40);
    assertThatThrownBy(() -> lot.correctShippedQuantity(89, false, null, null, AT))
        .isInstanceOfSatisfying(
            ConflictException.class,
            error ->
                assertThat(error.getCode()).isEqualTo("AUCTION_SHIPPED_QUANTITY_BELOW_RESULTS"));
    assertThatThrownBy(() -> lot.correctShippedQuantity(120, true, null, null, AT))
        .isInstanceOfSatisfying(
            ConflictException.class,
            error -> assertThat(error.getCode()).isEqualTo("AUCTION_SHIPPED_QUANTITY_LOCKED"));
  }

  @Test
  void anExpiredWindowIsAskedAboutAgainWhenSomethingIsLeft() {
    var lot = shipped(10);
    sale(lot, 1, 6);
    lot.expireAuctionWindow(DAY.plusDays(5), 1, DAY.plusDays(9), AT);

    lot.correctShippedQuantity(6, false, "operator", "오기", AT);
    assertThat(lot.getReviewItems())
        .singleElement()
        .extracting(AuctionLotReviewItem::getResolution)
        .isEqualTo(AuctionLotReviewResolution.QUANTITY_ADJUSTMENT);

    lot.correctShippedQuantity(10, false, "operator", "되돌림", AT);
    assertThat(lot.getReviewItems()).singleElement().matches(AuctionLotReviewItem::isOpen);
  }

  @Test
  void resultsHoldTheDescriptionTheDayAndTheLotItself() {
    var lot = shipped(100);
    var shipment = lot.getShipment();
    lot.correctDescription("팔레놉시스", "시험화이트", "1송이");
    shipment.correctShipmentDate(DAY.minusDays(1));
    sale(lot, 1, 10);

    lot.correctBoxes(9);
    assertThat(lot.getBoxes()).isEqualTo(9);
    assertRecorded(() -> lot.correctDescription("카틀레야", "미니퍼플", "1송이"));
    assertRecorded(() -> shipment.correctShipmentDate(DAY));
    assertRecorded(() -> shipment.removeLot(lot));
    assertThat(shipment.getShipmentDate()).isEqualTo(DAY.minusDays(1));
    assertThat(shipment.getLots()).containsExactly(lot);
  }

  private static void assertRecorded(Runnable action) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            ConflictException.class,
            error -> assertThat(error.getCode()).isEqualTo("AUCTION_LOT_RESULT_RECORDED"));
  }

  private static void sale(AuctionShipmentLot lot, int day, int quantity) {
    lot.recordCollectedResult(DAY.plusDays(day), quantity, 1000, "A", null, AT);
  }

  private static AuctionShipmentLot shipped(int quantity) {
    var shipment = new AuctionShipment(DAY, 1L, PartnerType.AUCTION_HOUSE);
    var lot = new AuctionShipmentLot("카틀레야", "미니퍼플", "2송이", 25, quantity);
    shipment.addLot(lot);
    return lot;
  }
}
