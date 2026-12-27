package com.greenhouse.backend.sales.auction.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.common.exception.ConflictException;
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
  void farmReturnDecisionResolvesTheInferredReturnItem() {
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

    lot.decideFollowUp(AuctionFollowUpMethod.FARM_RETURN, false, "확인자", "농장 반환", AT.plusDays(1));

    var item = lot.getReviewItems().getFirst();
    assertThat(item.getStatus()).isEqualTo(AuctionLotReviewStatus.RESOLVED);
    assertThat(item.getResolution()).isEqualTo(AuctionLotReviewResolution.FOLLOW_UP_DECISION);
    assertThat(item.getResolvedBy()).isEqualTo("확인자");
    assertThat(lot.hasOpenReview()).isFalse();
  }

  @Test
  void reauctionDecisionResolvesInferredReturn() {
    var lot = lot();
    lot.recordResult(DATE, null, AuctionAttemptStatus.RETURN_INFERRED, null, null, null, AT);

    lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, "결정자", "재경매", AT.plusDays(1));

    var item = lot.getReviewItems().getFirst();
    assertThat(item.getResolution()).isEqualTo(AuctionLotReviewResolution.FOLLOW_UP_DECISION);
    assertThat(item.getResolutionNote()).isEqualTo("재경매");
  }

  @Test
  void aResultBeyondTheRemainderIsRejectedWithoutChangingTheLedger() {
    var lot = lot();
    lot.applyResult(8, false, AT);

    assertThatThrownBy(() -> lot.applyResult(8, false, AT))
        .isInstanceOf(ConflictException.class)
        .hasFieldOrPropertyWithValue("code", "AUCTION_RESULT_EXCEEDS_REMAINDER");
    assertThat(lot.getSoldQuantity()).isEqualTo(8);
    assertThat(lot.getWaitingQuantity()).isEqualTo(2);
    assertThat(lot.getReviewItems()).isEmpty();
  }

  @Test
  void windowExpiryOpensOnlyAfterTheWindowEndedAndOnlyOnce() {
    var lot = lot();
    var end = DATE.plusDays(20);

    assertThat(lot.expireAuctionWindow(end, 3L, end, AT)).isEmpty();
    assertThat(lot.expireAuctionWindow(end, 3L, end.plusDays(1), AT)).isPresent();
    assertThat(lot.expireAuctionWindow(end, 3L, end.plusDays(2), AT)).isEmpty();

    assertThat(lot.getReviewItems())
        .singleElement()
        .satisfies(
            item -> {
              assertThat(item.getReviewType()).isEqualTo(AuctionLotReviewType.WINDOW_EXPIRED);
              assertThat(item.getWindowEndDate()).isEqualTo(end);
              assertThat(item.getRuleVersion()).isEqualTo(3L);
            });
    assertThat(lot.getWaitingQuantity()).isEqualTo(10);
    assertThat(lot.getStatusHistory()).isEmpty();
  }

  @Test
  void reauctionKeepsTheExpiryOpenAndFarmReturnResolvesIt() {
    var lot = lot();
    lot.recordResult(DATE, null, AuctionAttemptStatus.FAILED, null, null, null, AT);
    lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, "결정자", "재경매", AT);
    assertThat(lot.expireAuctionWindow(DATE.plusDays(30), 1L, DATE.plusDays(31), AT)).isPresent();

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
    assertThat(lot.expireAuctionWindow(DATE.plusDays(30), 1L, DATE.plusDays(40), AT)).isEmpty();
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
