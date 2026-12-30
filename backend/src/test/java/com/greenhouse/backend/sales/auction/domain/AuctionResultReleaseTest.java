package com.greenhouse.backend.sales.auction.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class AuctionResultReleaseTest {

  private static final LocalDate DAY = LocalDate.of(2026, 9, 8);
  private static final LocalDateTime AT = LocalDateTime.of(2026, 9, 20, 1, 2);
  private final AtomicLong ids = new AtomicLong();

  @Test
  void returnsTheSaleToTheRemainderAndRecordsTheChange() {
    var lot = lot(100);
    link(lot, DAY, 60, 100);
    long line = link(lot, DAY.plusDays(2), 32, 100);

    release(lot, line);

    assertThat(lot.getSoldQuantity()).isEqualTo(60);
    assertThat(lot.getWaitingQuantity()).isEqualTo(40);
    assertThat(lot.getAttempts()).hasSize(1);
    var history = lot.getStatusHistory().getLast();
    assertThat(history.getReason()).isEqualTo("경매 결과 연결 취소");
    assertThat(history.getMemo()).isEqualTo("잘못 연결");
    assertThat(history.getWorker()).isEqualTo("작업자");
    assertThat(history.getPreviousSoldQuantity()).isEqualTo(92);
    assertThat(history.getNewWaitingQuantity()).isEqualTo(40);
  }

  @Test
  void keepsTheOtherResultOfTheSameDayAndItsRound() {
    var lot = lot(100);
    long sale = link(lot, DAY, 30, 100);
    long failure = link(lot, DAY, 20, 0);
    var attempt = lot.getAttempts().getFirst();
    assertThat(attempt.getAttemptStatus()).isEqualTo(AuctionAttemptStatus.PARTIALLY_SOLD);

    release(lot, sale);

    assertThat(lot.getAttempts()).containsExactly(attempt);
    assertThat(attempt.getAttemptStatus()).isEqualTo(AuctionAttemptStatus.FAILED);
    assertThat(attempt.getResultLines()).extracting(AuctionResultLine::getId).containsOnly(failure);
    assertThat(lot.getWaitingQuantity()).isEqualTo(100);
  }

  @Test
  void givesLaterRoundsTheirEarlierNumbersBack() {
    var lot = lot(100);
    long first = link(lot, DAY, 10, 100);
    link(lot, DAY.plusDays(2), 10, 100);
    link(lot, DAY.plusDays(4), 10, 100);

    release(lot, first);
    assertThat(lot.getAttempts()).extracting(AuctionAttempt::getAttemptNo).containsExactly(1, 2);

    lot.recordCorrectedCollectedResult(DAY, 15, 100, null, null, AT);
    assertThat(lot.getAttempts()).extracting(AuctionAttempt::getAttemptNo).containsExactly(1, 2, 3);
    assertThat(lot.getSoldQuantity()).isEqualTo(35);
  }

  @Test
  void restoresInferredFailuresAndRepeatsThemWhenLinkedAgain() {
    var lot = lot(10);
    link(lot, DAY, 4, 100);
    var later = lot.inferRoundFailure(DAY.plusDays(2), 6);
    long sale = link(lot, DAY.plusDays(2), 5, 100);
    assertThat(later.getQuantity()).isEqualTo(1);

    release(lot, sale);
    assertThat(later.getQuantity()).isEqualTo(6);

    link(lot, DAY.plusDays(2), 5, 100);
    assertThat(later.getQuantity()).isEqualTo(1);
  }

  @Test
  void releasesAFailureWithoutMovingQuantities() {
    var lot = lot(10);
    long failure = link(lot, DAY, 10, 0);

    release(lot, failure);

    assertThat(lot.getAttempts()).isEmpty();
    assertThat(lot.getStatusHistory()).isEmpty();
    assertThat(lot.getWaitingQuantity()).isEqualTo(10);
    assertThat(lot.stage(lot.getAttempts())).isEqualTo(AuctionLotStage.AWAITING_AUCTION);
    assertThat(lot.isQuantityAdjustmentAllowed()).isTrue();
  }

  @Test
  void aCorrectedFailureMayPrecedeLaterResultsWithinWhatThatDayLeftUnsold() {
    var lot = lot(40);
    long failure = link(lot, DAY, 40, 0);
    link(lot, DAY.plusDays(2), 25, 100);
    release(lot, failure);

    // A new failure is not accepted behind later results; only a corrected one is.
    assertThatThrownBy(() -> link(lot, DAY, 30, 0)).isInstanceOf(ConflictException.class);
    assertThatThrownBy(() -> lot.recordCorrectedCollectedResult(DAY, 41, 0, null, null, AT))
        .isInstanceOf(ConflictException.class);
    lot.recordCorrectedCollectedResult(DAY, 30, 0, null, null, AT);

    assertThat(lot.getSoldQuantity()).isEqualTo(25);
    assertThat(lot.getAttempts())
        .extracting(AuctionAttempt::getAttemptStatus)
        .containsExactly(AuctionAttemptStatus.FAILED, AuctionAttemptStatus.SOLD);
  }

  @Test
  void opensTheExpiryReviewAgainWhenTheResultThatClosedItIsReleased() {
    var lot = lot(10);
    var review = lot.expireAuctionWindow(DAY, 3, DAY.plusDays(1), AT).orElseThrow();
    long sale = link(lot, DAY, 10, 100);
    assertThat(review.isOpen()).isFalse();

    release(lot, sale);

    assertThat(review.isOpen()).isTrue();
    assertThat(review.getResolvedAt()).isNull();
    assertThat(review.getResolution()).isNull();
  }

  @Test
  void isBlockedByWhatWasDecidedForTheRemainder() {
    var lot = lot(10);
    long sale = link(lot, DAY, 4, 100);
    assertThat(lot.resultReleaseBlocker(false)).isEmpty();
    assertThat(lot.resultReleaseBlocker(true)).contains(AuctionResultReleaseBlocker.RETURN_ARRIVAL);

    lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, "작업자", "재출품", AT);
    assertThat(lot.resultReleaseBlocker(false)).isEmpty();

    lot.decideFollowUp(AuctionFollowUpMethod.FARM_RETURN, false, "작업자", "반환", AT);
    assertThat(lot.resultReleaseBlocker(false))
        .contains(AuctionResultReleaseBlocker.FARM_RETURN_DECIDED);

    lot.decideFollowUp(AuctionFollowUpMethod.AUCTION_DISPOSAL, false, "작업자", "처리", AT);
    assertThat(lot.resultReleaseBlocker(false))
        .contains(AuctionResultReleaseBlocker.DISPOSAL_DECIDED);
    assertThatThrownBy(() -> release(lot, sale))
        .isInstanceOfSatisfying(
            ConflictException.class,
            error -> assertThat(error.getCode()).isEqualTo("COLLECTED_RESULT_RELEASE_BLOCKED"));
    assertThat(lot.getSoldQuantity()).isEqualTo(4);
  }

  private static AuctionShipmentLot lot(int quantity) {
    var lot = new AuctionShipmentLot("난", "품종", "상", null, quantity);
    new AuctionShipment(DAY.minusDays(1), 1L, PartnerType.AUCTION_HOUSE).addLot(lot);
    return lot;
  }

  private long link(AuctionShipmentLot lot, LocalDate day, int quantity, int unitPrice) {
    var line = lot.recordCollectedResult(day, quantity, unitPrice, null, null, AT);
    long id = ids.incrementAndGet();
    ReflectionTestUtils.setField(line, "id", id);
    return id;
  }

  private static void release(AuctionShipmentLot lot, long line) {
    lot.releaseCollectedResult(line, false, "작업자", "잘못 연결", AT);
  }
}
