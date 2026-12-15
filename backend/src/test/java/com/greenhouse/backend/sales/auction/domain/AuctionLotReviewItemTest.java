package com.greenhouse.backend.sales.auction.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class AuctionLotReviewItemTest {

  private static final LocalDate DATE = LocalDate.of(2026, 9, 8);
  private static final LocalDateTime AT = LocalDateTime.of(2026, 9, 8, 1, 0);

  @Test
  void opensResultLineItemsFromRecordedInspectionStatuses() {
    var lot = lot();
    lot.recordResult(
        DATE,
        null,
        AuctionAttemptStatus.PARTIALLY_SOLD,
        List.of(
            new AuctionResultLineInput("A", 3, 100, null, AuctionInspectionStatus.MATCH_FAILED),
            new AuctionResultLineInput("A", 2, 100, null, AuctionInspectionStatus.NORMAL)),
        null,
        null,
        AT);

    assertThat(lot.getReviewItems())
        .singleElement()
        .satisfies(
            item -> {
              assertThat(item.getReviewType()).isEqualTo(AuctionLotReviewType.RESULT_INSPECTION);
              assertThat(item.getResultLine().getInspectionStatus())
                  .isEqualTo(AuctionInspectionStatus.MATCH_FAILED);
              assertThat(item.isOpen()).isTrue();
            });
  }

  @Test
  void confirmedReturnResolvesTheInferredReturnItem() {
    var lot = lot();
    lot.recordResult(DATE, null, AuctionAttemptStatus.RETURN_INFERRED, null, null, null, AT);
    assertThat(lot.getReviewItems())
        .singleElement()
        .satisfies(
            item -> {
              assertThat(item.getReviewType()).isEqualTo(AuctionLotReviewType.INFERRED_RETURN);
              assertThat(item.getResultLine()).isNotNull();
            });
    assertThat(lot.hasOpenReview()).isTrue();

    lot.confirmReturn(10, DATE, "확인자", "도착", AT.plusDays(1));

    var item = lot.getReviewItems().getFirst();
    assertThat(item.getStatus()).isEqualTo(AuctionLotReviewStatus.RESOLVED);
    assertThat(item.getResolution()).isEqualTo(AuctionLotReviewResolution.RETURN_CONFIRMATION);
    assertThat(item.getResolvedBy()).isEqualTo("확인자");
    assertThat(lot.hasOpenReview()).isFalse();
  }

  @Test
  void reauctionDecisionResolvesInferredReturnAndLinksTheDecision() {
    var lot = lot();
    lot.recordResult(DATE, null, AuctionAttemptStatus.RETURN_INFERRED, null, null, null, AT);

    lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, "결정자", "재경매", AT.plusDays(1));
    lot.linkReviewResolution(AuctionLotReviewResolution.FOLLOW_UP_DECISION, 77L);

    var item = lot.getReviewItems().getFirst();
    assertThat(item.getResolution()).isEqualTo(AuctionLotReviewResolution.FOLLOW_UP_DECISION);
    assertThat(item.getResolutionReferenceId()).isEqualTo(77L);
    assertThat(item.getResolutionNote()).isEqualTo("재경매");
  }

  @Test
  void repeatedQuantityMismatchKeepsOneOpenItem() {
    var lot = lot();
    lot.applyResult(8, 0, false, false, AT);
    lot.applyResult(8, 0, false, false, AT);
    lot.applyResult(1, 0, false, false, AT);

    assertThat(lot.getCurrentStatus()).isEqualTo(AuctionLotStatus.QUANTITY_MISMATCH);
    assertThat(lot.getReviewItems())
        .singleElement()
        .satisfies(
            item -> {
              assertThat(item.getReviewType()).isEqualTo(AuctionLotReviewType.QUANTITY_MISMATCH);
              assertThat(item.getResultLine()).isNull();
            });
  }

  @Test
  void manualStatusChangeOpensAndClosesTheItemTheStatusStandsFor() {
    var lot = lot();
    lot.changeStatus(AuctionLotStatus.REVIEW_REQUIRED, "확인 필요", "작업자", null, AT);
    assertThat(lot.getReviewItems())
        .singleElement()
        .satisfies(
            item -> assertThat(item.getReviewType()).isEqualTo(AuctionLotReviewType.MANUAL_REVIEW));

    lot.changeStatus(AuctionLotStatus.WAITING, "확인 완료", "작업자", null, AT.plusHours(1));

    assertThat(lot.getReviewItems().getFirst().getResolution())
        .isEqualTo(AuctionLotReviewResolution.STATUS_CHANGE);
    assertThat(lot.hasOpenReview()).isFalse();
  }

  @Test
  void windowExpiryOpensOnlyAfterTheWindowEndedAndOnlyOnce() {
    var lot = lot();
    var end = DATE.plusDays(20);

    assertThat(lot.expireAuctionWindow(end, 3L, end, AT)).isFalse();
    assertThat(lot.expireAuctionWindow(end, 3L, end.plusDays(1), AT)).isTrue();
    assertThat(lot.expireAuctionWindow(end, 3L, end.plusDays(2), AT)).isFalse();

    assertThat(lot.getReviewItems())
        .singleElement()
        .satisfies(
            item -> {
              assertThat(item.getReviewType()).isEqualTo(AuctionLotReviewType.WINDOW_EXPIRED);
              assertThat(item.getWindowEndDate()).isEqualTo(end);
              assertThat(item.getRuleVersion()).isEqualTo(3L);
            });
    assertThat(lot.getWaitingQuantity()).isEqualTo(10);
    assertThat(lot.getCurrentStatus()).isEqualTo(AuctionLotStatus.WAITING);
    assertThat(lot.getStatusHistory()).isEmpty();
  }

  @Test
  void reauctionKeepsTheExpiryOpenAndFarmReturnResolvesIt() {
    var lot = lot();
    lot.recordResult(DATE, null, AuctionAttemptStatus.FAILED, null, null, null, AT);
    lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, "결정자", "재경매", AT);
    assertThat(lot.expireAuctionWindow(DATE.plusDays(30), 1L, DATE.plusDays(31), AT)).isTrue();

    lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, "결정자", "다시 재경매", AT);
    assertThat(lot.hasOpenReview()).isTrue();

    lot.decideFollowUp(AuctionFollowUpMethod.FARM_RETURN, false, "결정자", "농장 반환", AT);
    assertThat(lot.hasOpenReview()).isFalse();
    assertThat(lot.isWindowExpiryCandidate()).isFalse();
  }

  @Test
  void lateSaleOfTheRemainderResolvesTheExpiryWhichIsNeverReopened() {
    var lot = lot();
    lot.expireAuctionWindow(DATE.plusDays(30), 1L, DATE.plusDays(31), AT);

    lot.recordResult(
        DATE.plusDays(32),
        null,
        AuctionAttemptStatus.SOLD,
        List.of(new AuctionResultLineInput("A", 10, 100, null, null)),
        null,
        null,
        AT);

    var item = lot.getReviewItems().getFirst();
    assertThat(item.getResolution()).isEqualTo(AuctionLotReviewResolution.RESULT);
    assertThat(lot.isWindowExpiryCandidate()).isFalse();
    assertThat(lot.expireAuctionWindow(DATE.plusDays(30), 1L, DATE.plusDays(40), AT)).isFalse();
  }

  @Test
  void partialLateSaleKeepsTheExpiryOpen() {
    var lot = lot();
    lot.expireAuctionWindow(DATE.plusDays(30), 1L, DATE.plusDays(31), AT);

    lot.recordResult(
        DATE.plusDays(32),
        null,
        AuctionAttemptStatus.PARTIALLY_SOLD,
        List.of(new AuctionResultLineInput("A", 4, 100, null, null)),
        null,
        null,
        AT);

    assertThat(lot.hasOpenReview()).isTrue();
  }

  private static AuctionShipmentLot lot() {
    return new AuctionShipmentLot("난", "품종", "A", null, 10);
  }
}
