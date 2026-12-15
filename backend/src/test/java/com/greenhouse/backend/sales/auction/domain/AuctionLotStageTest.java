package com.greenhouse.backend.sales.auction.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class AuctionLotStageTest {

  private static final LocalDate SHIPMENT = LocalDate.of(2026, 9, 7);
  private static final LocalDate DATE = SHIPMENT.plusDays(1);
  private static final LocalDateTime AT = LocalDateTime.of(2026, 9, 9, 1, 0);

  @Test
  void anUnconfirmedFailureInferenceIsNotAResult() {
    var lot = lot(10);
    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.AWAITING_AUCTION);
    assertThat(lot.availableActions(lot.getAttempts(), false))
        .containsExactly(AuctionLotAction.ADJUST_QUANTITY);

    lot.inferRoundFailure(DATE, 10);

    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.AWAITING_AUCTION);
  }

  @Test
  void followsTheRemainderThroughFailureReturnDecisionAndArrival() {
    var lot = lot(10);
    lot.recordResult(DATE, null, AuctionAttemptStatus.FAILED, null, null, null, AT);
    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.REAUCTION_WAITING);
    assertThat(lot.availableActions(lot.getAttempts(), false))
        .containsExactly(AuctionLotAction.DECIDE_FOLLOW_UP);

    lot.decideFollowUp(AuctionFollowUpMethod.FARM_RETURN, false, "작업자", "농장 반환", AT);
    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.RETURN_PENDING);
    assertThat(lot.availableActions(lot.getAttempts(), false))
        .containsExactly(AuctionLotAction.DECIDE_FOLLOW_UP, AuctionLotAction.RECORD_ARRIVAL);

    lot.recordActualArrival(4, DATE.plusDays(1), "작업자", AT);
    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.RETURN_PENDING);

    lot.recordActualArrival(6, DATE.plusDays(2), "작업자", AT);
    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.CLOSED);
  }

  @Test
  void closesWhenSoldOrDisposed() {
    var sold = lot(10);
    sold.recordResult(
        DATE,
        null,
        AuctionAttemptStatus.PARTIALLY_SOLD,
        List.of(new AuctionResultLineInput("A", 4, 1_000, null, null)),
        null,
        null,
        AT);
    assertThat(sold.stage(sold.getAttempts())).isEqualTo(AuctionLotStage.REAUCTION_WAITING);

    sold.decideFollowUp(AuctionFollowUpMethod.AUCTION_DISPOSAL, false, "작업자", "경매장 처리", AT);

    assertThat(sold.stage(sold.getAttempts())).isEqualTo(AuctionLotStage.CLOSED);
    assertThat(sold.availableActions(sold.getAttempts(), false)).isEmpty();
  }

  @Test
  void aManualReturnInferenceOpensAReviewAndKeepsTheRemainderWaiting() {
    var lot = lot(10);
    lot.recordResult(DATE, null, AuctionAttemptStatus.RETURN_INFERRED, null, null, null, AT);

    assertThat(lot.getWaitingQuantity()).isEqualTo(10);
    assertThat(lot.getReturnedQuantity()).isZero();
    assertThat(lot.getOpenReviewItems())
        .singleElement()
        .satisfies(
            item -> {
              assertThat(item.getReviewType()).isEqualTo(AuctionLotReviewType.INFERRED_RETURN);
              assertThat(item.getReason()).isEqualTo("수동 입력의 반환 추정");
            });
    // The open inference stops round failure inference for later rounds.
    assertThat(lot.unknownRoundQuantity(DATE.plusDays(2))).isZero();
    assertThat(lot.availableActions(lot.getAttempts(), false))
        .containsExactly(AuctionLotAction.DECIDE_FOLLOW_UP, AuctionLotAction.DISMISS_REVIEW);

    lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, "작업자", "재경매", AT);

    assertThat(lot.hasOpenReview()).isFalse();
    assertThat(lot.getWaitingQuantity()).isEqualTo(10);
    assertThat(lot.unknownRoundQuantity(DATE.plusDays(2))).isEqualTo(10);
  }

  @Test
  void aSaleOfTheWholeRemainderResolvesTheReturnInference() {
    var lot = lot(10);
    lot.recordResult(DATE, null, AuctionAttemptStatus.RETURN_INFERRED, null, null, null, AT);

    lot.recordCollectedResult(DATE.plusDays(2), 10, 1_000, "A", null, AT);

    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.CLOSED);
    assertThat(lot.getReviewItems())
        .singleElement()
        .satisfies(
            item -> assertThat(item.getResolution()).isEqualTo(AuctionLotReviewResolution.RESULT));
  }

  @Test
  void dismissesAnOpenReviewOnceWithoutChangingQuantities() {
    var lot = lot(10);
    lot.recordResult(DATE, null, AuctionAttemptStatus.RETURN_INFERRED, null, null, null, AT);
    var item = lot.getOpenReviewItems().getFirst();
    ReflectionTestUtils.setField(item, "id", 7L);

    assertThatThrownBy(() -> lot.dismissReview(7L, "작업자", " ", AT))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> lot.dismissReview(8L, "작업자", "확인", AT))
        .isInstanceOf(NotFoundException.class);

    lot.dismissReview(7L, "작업자", " 경매장 확인 결과 재경매 중 ", AT);

    assertThat(item.getStatus()).isEqualTo(AuctionLotReviewStatus.DISMISSED);
    assertThat(item.getResolution()).isNull();
    assertThat(item.getResolutionNote()).isEqualTo("경매장 확인 결과 재경매 중");
    assertThat(item.getResolvedBy()).isEqualTo("작업자");
    assertThat(lot.getWaitingQuantity()).isEqualTo(10);
    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.REAUCTION_WAITING);
    assertThatThrownBy(() -> lot.dismissReview(7L, "작업자", "다시", AT))
        .isInstanceOfSatisfying(
            ConflictException.class,
            exception ->
                assertThat(exception.getCode()).isEqualTo("AUCTION_REVIEW_ALREADY_CLOSED"));
  }

  @Test
  void theStatusApiDoesNotCancelLots() {
    var lot = lot(10);

    assertThatThrownBy(() -> lot.changeStatus(AuctionLotStatus.CANCELLED, "취소", "작업자", null, AT))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(lot.getCurrentStatus()).isEqualTo(AuctionLotStatus.WAITING);
  }

  private static AuctionShipmentLot lot(int quantity) {
    var shipment = new AuctionShipment(SHIPMENT, 1L, PartnerType.AUCTION_HOUSE);
    var lot = new AuctionShipmentLot("난", "품종", "A", null, quantity);
    shipment.addLot(lot);
    return lot;
  }
}
