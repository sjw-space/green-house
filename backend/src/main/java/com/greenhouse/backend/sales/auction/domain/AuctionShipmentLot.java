package com.greenhouse.backend.sales.auction.domain;

import com.greenhouse.backend.common.domain.BaseEntity;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "auction_shipment_lots")
public class AuctionShipmentLot extends BaseEntity {

  @Id
  @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "auction_shipment_lots_id_seq")
  @SequenceGenerator(
      name = "auction_shipment_lots_id_seq",
      sequenceName = "auction_shipment_lots_id_seq",
      allocationSize = 50)
  private Long id;

  @Version
  @Column(nullable = false)
  private Long version;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "shipment_id", nullable = false)
  private AuctionShipment shipment;

  @Column(name = "item_name", nullable = false)
  private String itemName;

  @Column(name = "variety_name", nullable = false)
  private String varietyName;

  @Column(name = "shipment_grade")
  private String shipmentGrade;

  @Column private Integer boxes;

  @Column(name = "shipped_quantity", nullable = false)
  private Integer shippedQuantity;

  @Column(name = "sold_quantity", nullable = false)
  private Integer soldQuantity;

  @Column(name = "waiting_quantity", nullable = false)
  private Integer waitingQuantity;

  @Column(name = "returned_quantity", nullable = false)
  private Integer returnedQuantity;

  @Enumerated(EnumType.STRING)
  @Column(name = "follow_up_method")
  private AuctionFollowUpMethod followUpMethod;

  @Column(name = "disposed_quantity", nullable = false)
  private Integer disposedQuantity = 0;

  @Column(name = "inferred_return_quantity", nullable = false)
  private Integer inferredReturnQuantity = 0;

  @Column(name = "return_confirmed_date")
  private LocalDate returnConfirmedDate;

  @Column(columnDefinition = "text")
  private String memo;

  @OneToMany(mappedBy = "shipmentLot", cascade = CascadeType.ALL, orphanRemoval = true)
  @OrderBy("auctionDate ASC, attemptNo ASC")
  private List<AuctionAttempt> attempts = new ArrayList<>();

  @OneToMany(mappedBy = "shipmentLot", cascade = CascadeType.ALL, orphanRemoval = true)
  @OrderBy("changedAt ASC, id ASC")
  private List<AuctionLotStatusHistory> statusHistory = new ArrayList<>();

  // Review items are closed, never removed: the resolution is the record of the review. They
  // leave only with the lot itself, when a draft shipment without auction history is deleted.
  @OneToMany(mappedBy = "lot", cascade = CascadeType.ALL)
  @OrderBy("id ASC")
  private List<AuctionLotReviewItem> reviewItems = new ArrayList<>();

  public AuctionShipmentLot(
      String itemName, String varietyName, String grade, Integer boxes, Integer quantity) {
    this(itemName, varietyName, grade, boxes, quantity, null);
  }

  public AuctionShipmentLot(
      String itemName,
      String varietyName,
      String grade,
      Integer boxes,
      Integer quantity,
      String memo) {
    this.itemName = itemName;
    this.varietyName = varietyName;
    this.shipmentGrade = grade;
    this.boxes = boxes;
    this.memo = memo;
    this.shippedQuantity = quantity;
    this.soldQuantity = 0;
    this.waitingQuantity = quantity;
    this.returnedQuantity = 0;
  }

  void setShipment(AuctionShipment shipment) {
    this.shipment = shipment;
  }

  public void addAttempt(AuctionAttempt attempt) {
    attempts.add(attempt);
    attempt.setShipmentLot(this);
  }

  /**
   * Moves sold quantity out of the remainder. A sale larger than the remainder is rejected: the
   * quantity ledger must always balance (ADR-005 3.1, DB CHECK).
   */
  public void applyResult(int sold, boolean returnInferred, LocalDateTime changedAt) {
    if (sold < 0 || sold > waitingQuantity)
      throw new ConflictException("AUCTION_RESULT_EXCEEDS_REMAINDER", "경매 결과 수량이 남은 대기 수량을 넘습니다.");
    int previousSold = soldQuantity;
    int previousWaiting = waitingQuantity;
    soldQuantity += sold;
    waitingQuantity -= sold;
    recordChange(
        "경매 결과 반영", null, null, changedAt, previousSold, previousWaiting, returnedQuantity);
    if (waitingQuantity == 0 && !returnInferred) {
      // A result that leaves no remainder disproves any return inference on it.
      resolveReviews(
          Set.of(AuctionLotReviewType.WINDOW_EXPIRED, AuctionLotReviewType.INFERRED_RETURN),
          AuctionLotReviewResolution.RESULT,
          null,
          "경매 결과로 잔량 0",
          changedAt);
    }
  }

  public void recordResult(
      LocalDate auctionDate,
      Integer requestedAttemptNo,
      AuctionAttemptStatus attemptStatus,
      List<AuctionResultLineInput> resultLines,
      String requestedFailedReason,
      String requestedMemo,
      LocalDateTime changedAt) {
    if (followUpMethod == AuctionFollowUpMethod.FARM_RETURN
        || followUpMethod == AuctionFollowUpMethod.AUCTION_DISPOSAL)
      throw new ConflictException(
          "AUCTION_RESULT_FOLLOW_UP_LOCKED", "현재 후속 처리 결정에서는 경매 결과를 추가할 수 없습니다.");
    if (attempts.stream()
        .anyMatch(
            attempt ->
                attempt.isCollected()
                    && attempt.getAuctionDate().equals(auctionDate)
                    && !attempt.isInferenceOnly()))
      throw new ConflictException(
          "COLLECTED_RESULT_ALREADY_RECORDED", "같은 경매일에 수집 결과가 이미 반영되었습니다.");
    if (getWaitingQuantity() <= 0)
      throw new IllegalArgumentException("대기 수량이 없는 출하 품목에는 경매 결과를 추가할 수 없습니다.");
    int waitingQuantity = getWaitingQuantity();
    int attemptNo = resolveAttemptNo(requestedAttemptNo);
    validateAttemptNo(auctionDate, attemptNo);

    String failedReason = normalize(requestedFailedReason);
    String memo = normalize(requestedMemo);
    var attempt = new AuctionAttempt(auctionDate, attemptNo, attemptStatus, failedReason, memo);

    switch (attemptStatus) {
      case SOLD -> {
        int soldQuantity = addSoldLines(attempt, resultLines);
        if (soldQuantity != waitingQuantity)
          throw new IllegalArgumentException("낙찰 상태에서는 남은 대기 수량 전체를 입력해야 합니다.");
        attempt.recalculateStatus();
        addAttempt(attempt);
        applyResult(soldQuantity, false, changedAt);
      }
      case PARTIALLY_SOLD -> {
        int soldQuantity = addSoldLines(attempt, resultLines);
        if (soldQuantity >= waitingQuantity)
          throw new IllegalArgumentException("부분 낙찰은 대기 수량보다 적어야 합니다.");
        attempt.addResultLine(
            new AuctionResultLine(
                auctionDate,
                null,
                waitingQuantity - soldQuantity,
                0,
                0,
                failedReason == null ? "잔량 유찰" : failedReason,
                AuctionInspectionStatus.NORMAL));
        attempt.recalculateStatus();
        addAttempt(attempt);
        applyResult(soldQuantity, false, changedAt);
      }
      case FAILED -> {
        attempt.addResultLine(
            new AuctionResultLine(
                auctionDate,
                null,
                waitingQuantity,
                0,
                0,
                failedReason == null ? "유찰" : failedReason,
                AuctionInspectionStatus.NORMAL));
        attempt.recalculateStatus();
        addAttempt(attempt);
        applyResult(0, false, changedAt);
      }
      case RETURN_INFERRED -> {
        attempt.addResultLine(
            new AuctionResultLine(
                auctionDate,
                null,
                waitingQuantity,
                0,
                0,
                failedReason == null ? "반환 추정" : failedReason,
                AuctionInspectionStatus.RETURN_INFERRED));
        attempt.recalculateStatus();
        addAttempt(attempt);
        // A return inference is a review, not a return: the remainder stays waiting until the
        // follow-up decision or the arrival settles it (ADR-005 3.7).
        applyResult(0, true, changedAt);
      }
      default -> throw new IllegalArgumentException("지원하지 않는 경매 결과 상태입니다.");
    }
    openResultLineReviews(attempt, changedAt);
    reconcileInferredFailures(auctionDate);
  }

  private void openResultLineReviews(AuctionAttempt attempt, LocalDateTime at) {
    for (var line : attempt.getResultLines()) {
      var status = line.getInspectionStatus();
      if (status == AuctionInspectionStatus.RETURN_INFERRED) {
        openReview(AuctionLotReviewType.INFERRED_RETURN, line, "수동 입력의 반환 추정", null, at);
      } else if (AuctionInspectionStatus.reviewStatuses().contains(status)) {
        openReview(AuctionLotReviewType.RESULT_INSPECTION, line, "검수 필요 결과: " + status, null, at);
      }
    }
  }

  public boolean isCollectedMatchingAvailable() {
    return followUpMethod != AuctionFollowUpMethod.FARM_RETURN
        && followUpMethod != AuctionFollowUpMethod.AUCTION_DISPOSAL
        && disposedQuantity == 0
        && isQuantityBalanced();
  }

  public int collectedResultCapacity(LocalDate date, List<AuctionAttempt> results) {
    return collectedResultCapacity(date, results, false);
  }

  public int collectedSaleCapacity(LocalDate date, List<AuctionAttempt> results) {
    return collectedResultCapacity(date, results, true);
  }

  private int collectedResultCapacity(
      LocalDate date, List<AuctionAttempt> results, boolean allowBackdatedSale) {
    if (!isCollectedMatchingAvailable()
        || results.stream()
            .anyMatch(attempt -> attempt.getAuctionDate().equals(date) && !attempt.isCollected()))
      return 0;
    var relevant =
        results.stream().filter(attempt -> !attempt.getAuctionDate().isBefore(date)).toList();
    if (relevant.isEmpty()) return waitingQuantity;
    boolean backdated =
        relevant.stream()
            .anyMatch(
                attempt -> attempt.getAuctionDate().isAfter(date) && !attempt.isInferenceOnly());
    if (backdated
        && (!allowBackdatedSale
            || returnedQuantity > 0
            || inferredReturnQuantity > 0
            || returnConfirmedDate != null
            || relevant.stream()
                .anyMatch(
                    attempt ->
                        !attempt.isCollected()
                            || attempt.getAttemptStatus() == AuctionAttemptStatus.RETURN_INFERRED)))
      return 0;

    var byDate =
        relevant.stream()
            .collect(
                Collectors.groupingBy(
                    AuctionAttempt::getAuctionDate, TreeMap::new, Collectors.toList()));
    long capacity = waitingQuantity;
    long soldAfter = 0;
    for (var day : byDate.descendingMap().values()) {
      long failed = 0;
      long sold = 0;
      for (var attempt : day) {
        for (var line : attempt.getResultLines()) {
          if (line.isUnconfirmedInferredFailure()) continue;
          if (line.getAmount() == 0) failed += line.getQuantity();
          else sold += line.getQuantity();
        }
      }
      // Sales inserted on date consume the balance available to each subsequent day's failures.
      capacity = Math.min(capacity, waitingQuantity + soldAfter - failed);
      soldAfter += sold;
    }
    return Math.toIntExact(Math.max(0, capacity));
  }

  public AuctionResultLine recordCollectedResult(
      LocalDate date, int quantity, int unitPrice, String grade, String memo, LocalDateTime at) {
    return recordCollectedResult(date, quantity, unitPrice, grade, memo, at, false);
  }

  public AuctionResultLine recordCollectedResult(
      LocalDate date,
      int quantity,
      int unitPrice,
      String grade,
      String memo,
      LocalDateTime at,
      boolean automatic) {
    if (unitPrice < 0
        || quantity < 1
        || quantity > collectedResultCapacity(date, attempts, unitPrice > 0 && !automatic))
      throw new ConflictException(
          "COLLECTED_RESULT_CAPACITY_CHANGED", "출하 품목의 경매 결과 반영 가능 수량이 바뀌었습니다.");
    return addCollectedResult(date, quantity, unitPrice, grade, memo, at);
  }

  private AuctionResultLine addCollectedResult(
      LocalDate date, int quantity, int unitPrice, String grade, String memo, LocalDateTime at) {
    int amount = soldAmount(quantity, unitPrice);
    var attempt = collectedAttempt(date);
    var line =
        new AuctionResultLine(
            date,
            normalize(grade),
            quantity,
            unitPrice,
            amount,
            normalize(memo),
            AuctionInspectionStatus.NORMAL);
    attempt.addResultLine(line);
    attempt.recalculateStatus();
    reconcileInferredFailures(date);
    applyResult(unitPrice > 0 ? quantity : 0, false, at);
    return line;
  }

  /**
   * Records again a collected result that was just released, for the same auction day. Unlike a new
   * failure, a corrected one may precede later results: it replaces a line they already followed.
   */
  public AuctionResultLine recordCorrectedCollectedResult(
      LocalDate date, int quantity, int unitPrice, String grade, String memo, LocalDateTime at) {
    if (quantity > correctedResultCapacity(date, unitPrice > 0))
      throw new ConflictException(
          "COLLECTED_RESULT_CAPACITY_CHANGED", "출하 품목의 경매 결과 반영 가능 수량이 바뀌었습니다.");
    return addCollectedResult(date, quantity, unitPrice, grade, memo, at);
  }

  private int correctedResultCapacity(LocalDate date, boolean sale) {
    boolean precedesResults =
        attempts.stream()
            .anyMatch(
                attempt -> attempt.getAuctionDate().isAfter(date) && !attempt.isInferenceOnly());
    if (sale || !precedesResults) return collectedResultCapacity(date, attempts, sale);
    if (!isCollectedMatchingAvailable()) return 0;
    // What the auction day left unsold, less the failures already recorded for it.
    return roundFailureBalance(date);
  }

  /** Why a collected result linked to this lot cannot be released now; empty when it can. */
  public Optional<AuctionResultReleaseBlocker> resultReleaseBlocker(boolean hasValidArrivals) {
    if (hasValidArrivals || returnedQuantity > 0)
      return Optional.of(AuctionResultReleaseBlocker.RETURN_ARRIVAL);
    if (disposedQuantity > 0 || followUpMethod == AuctionFollowUpMethod.AUCTION_DISPOSAL)
      return Optional.of(AuctionResultReleaseBlocker.DISPOSAL_DECIDED);
    // Without its result the lot could no longer change the decision, so the decision goes first.
    if (followUpMethod == AuctionFollowUpMethod.FARM_RETURN)
      return Optional.of(AuctionResultReleaseBlocker.FARM_RETURN_DECIDED);
    return Optional.empty();
  }

  /**
   * Takes a collected result line off the lot: its sale returns to the remainder and the lot's
   * auction history reads as if the result had not been linked. The caller keeps the record of what
   * was linked.
   */
  public void releaseCollectedResult(
      long resultLineId, boolean hasValidArrivals, String actor, String note, LocalDateTime at) {
    var blocker = resultReleaseBlocker(hasValidArrivals);
    if (blocker.isPresent())
      throw new ConflictException(
          "COLLECTED_RESULT_RELEASE_BLOCKED", "후속 처리가 진행된 출하 품목의 경매 결과는 연결을 취소할 수 없습니다.");
    var attempt =
        attempts.stream()
            .filter(
                candidate ->
                    candidate.isCollected()
                        && candidate.getResultLines().stream()
                            .anyMatch(line -> Objects.equals(line.getId(), resultLineId)))
            .findFirst()
            .orElseThrow(() -> new NotFoundException("경매 결과 행을 찾을 수 없습니다."));
    var line =
        attempt.getResultLines().stream()
            .filter(candidate -> Objects.equals(candidate.getId(), resultLineId))
            .findFirst()
            .orElseThrow();
    int sold = line.getAmount() > 0 ? line.getQuantity() : 0;
    if (sold > soldQuantity)
      throw new ConflictException(
          "COLLECTED_RESULT_RELEASE_BLOCKED", "출하 품목의 판매 수량이 연결된 수량보다 적습니다.");

    attempt.removeResultLine(line);
    if (attempt.getResultLines().isEmpty()) removeCollectedAttempt(attempt);
    else attempt.recalculateStatus();
    int previousSold = soldQuantity;
    int previousWaiting = waitingQuantity;
    soldQuantity -= sold;
    waitingQuantity += sold;
    reconcileInferredFailures(attempt.getAuctionDate());
    recordChange("경매 결과 연결 취소", actor, note, at, previousSold, previousWaiting, returnedQuantity);
    // The result that disproved these inferences is gone, and a closed one is never opened again.
    if (previousWaiting == 0 && waitingQuantity > 0)
      reviewItems.forEach(AuctionLotReviewItem::reopenAfterResultReleased);
  }

  /** A linked result or a confirmed failure; an inferred failure is only a guess. */
  public boolean hasRecordedResult() {
    return soldQuantity > 0 || hasResult(attempts);
  }

  void requireNoRecordedResult() {
    if (hasRecordedResult())
      throw new ConflictException(
          "AUCTION_LOT_RESULT_RECORDED", "경매 결과가 있는 출하 품목은 결과 연결을 먼저 취소해야 합니다.");
  }

  /** The smallest shipped quantity every recorded sale and failure still fits in. */
  public int minimumShippedQuantity() {
    int minimum = shippedQuantity - waitingQuantity;
    long soldUntil = 0;
    var linesByDate =
        attempts.stream()
            .flatMap(attempt -> attempt.getResultLines().stream())
            .filter(line -> !line.isUnconfirmedInferredFailure())
            .collect(
                Collectors.groupingBy(
                    AuctionResultLine::getAuctionDate, TreeMap::new, Collectors.toList()));
    for (var day : linesByDate.values()) {
      long failed = 0;
      for (var line : day) {
        if (line.getAmount() > 0) soldUntil += line.getQuantity();
        else failed += line.getQuantity();
      }
      minimum = Math.max(minimum, Math.toIntExact(soldUntil + failed));
    }
    return minimum;
  }

  /**
   * Corrects how much was shipped. The difference goes to the remainder, so the recorded results
   * keep their quantities.
   */
  public void correctShippedQuantity(
      int quantity, boolean hasValidArrivals, String actor, String note, LocalDateTime at) {
    if (quantity == shippedQuantity) return;
    if (resultReleaseBlocker(hasValidArrivals).isPresent())
      throw new ConflictException(
          "AUCTION_SHIPPED_QUANTITY_LOCKED", "후속 처리가 진행된 출하 품목의 출하 수량은 고칠 수 없습니다.");
    if (quantity < 1 || quantity < minimumShippedQuantity())
      throw new ConflictException(
          "AUCTION_SHIPPED_QUANTITY_BELOW_RESULTS", "출하 수량은 연결된 경매 결과 수량보다 적을 수 없습니다.");
    int previousWaiting = waitingQuantity;
    waitingQuantity += quantity - shippedQuantity;
    shippedQuantity = quantity;
    attempts.stream()
        .map(AuctionAttempt::getAuctionDate)
        .min(LocalDate::compareTo)
        .ifPresent(this::reconcileInferredFailures);
    recordChange("출하 수량 정정", actor, note, at, soldQuantity, previousWaiting, returnedQuantity);
    if (previousWaiting == 0) {
      reviewItems.forEach(AuctionLotReviewItem::reopenAfterQuantityRaised);
    } else if (waitingQuantity == 0) {
      resolveReviews(
          Set.of(AuctionLotReviewType.WINDOW_EXPIRED, AuctionLotReviewType.INFERRED_RETURN),
          AuctionLotReviewResolution.QUANTITY_ADJUSTMENT,
          actor,
          note,
          at);
    }
  }

  /** Corrects what was shipped. Results are matched by these values, so they go first. */
  public void correctDescription(String itemName, String varietyName, String shipmentGrade) {
    requireNoRecordedResult();
    this.itemName = itemName;
    this.varietyName = varietyName;
    this.shipmentGrade = shipmentGrade;
  }

  public void correctBoxes(Integer boxes) {
    if (boxes != null && boxes < 1) throw new IllegalArgumentException("상자 수는 1 이상이어야 합니다.");
    this.boxes = boxes;
  }

  public void correctMemo(String memo) {
    this.memo = memo;
  }

  /** An auction held on or before the shipment day cannot have left this lot unsold. */
  void followShipmentDate(LocalDate date) {
    requireNoRecordedResult();
    attempts.stream()
        .filter(attempt -> !attempt.getAuctionDate().isAfter(date))
        .toList()
        .forEach(this::removeCollectedAttempt);
  }

  /** Quantity whose result on an auction day held after shipment is still unknown. */
  public int unknownRoundQuantity(LocalDate date) {
    if (!shipment.getShipmentDate().isBefore(date)
        || !isCollectedMatchingAvailable()
        || returnedQuantity > 0
        || inferredReturnQuantity > 0
        || returnConfirmedDate != null
        || hasOpenReview(AuctionLotReviewType.INFERRED_RETURN)
        || attempts.stream()
            .anyMatch(
                attempt ->
                    attempt.getAuctionDate().equals(date)
                        && (!attempt.isCollected()
                            || attempt.getResultLines().stream()
                                .anyMatch(AuctionResultLine::isInferredFailure)))) return 0;

    // Historical totals without dated sale lines cannot establish a particular round's balance.
    long recordedSold =
        attempts.stream()
            .flatMap(attempt -> attempt.getResultLines().stream())
            .filter(line -> line.getAmount() > 0)
            .mapToLong(AuctionResultLine::getQuantity)
            .sum();
    return recordedSold == soldQuantity ? roundFailureBalance(date) : 0;
  }

  /** Records an unconfirmed failure inference. It keeps the lot quantities and status. */
  /** Records the inference and returns its result line; its id is assigned when flushed. */
  public AuctionResultLine inferRoundFailure(LocalDate date, int quantity) {
    if (quantity <= 0 || quantity != unknownRoundQuantity(date))
      throw new ConflictException("AUCTION_ROUND_FAILURES_CHANGED", "유찰 추정 가능 수량이 바뀌었습니다.");
    var attempt = collectedAttempt(date);
    var line = AuctionResultLine.inferredFailure(date, quantity);
    attempt.addResultLine(line);
    attempt.recalculateStatus();
    return line;
  }

  public void confirmInferredRoundFailure(
      long resultLineId, int quantity, LocalDateTime at, String actor) {
    var line =
        attempts.stream()
            .flatMap(attempt -> attempt.getResultLines().stream())
            .filter(result -> Objects.equals(result.getId(), resultLineId))
            .findFirst()
            .orElseThrow(() -> new NotFoundException("경매 결과 행을 찾을 수 없습니다."));
    // The confirmed failure is a result, so the stage becomes re-auction waiting; quantities stay.
    line.confirmInferredFailure(quantity, at, actor);
  }

  /** Cancels an unconfirmed failure inference; the round leaves the lot's history. */
  public void dismissInferredRoundFailure(
      long resultLineId, int quantity, LocalDateTime at, String actor) {
    for (var attempt : attempts) {
      for (var line : attempt.getResultLines()) {
        if (Objects.equals(line.getId(), resultLineId)) {
          line.dismissInferredFailure(quantity, at, actor);
          attempt.recalculateStatus();
          return;
        }
      }
    }
    throw new NotFoundException("경매 결과 행을 찾을 수 없습니다.");
  }

  private int roundFailureBalance(LocalDate date) {
    long accounted =
        attempts.stream()
            .filter(attempt -> !attempt.getAuctionDate().isAfter(date))
            .flatMap(attempt -> attempt.getResultLines().stream())
            .filter(
                line ->
                    !line.isUnconfirmedInferredFailure()
                        && (line.getAmount() > 0 || line.getAuctionDate().equals(date)))
            .mapToLong(AuctionResultLine::getQuantity)
            .sum();
    return Math.toIntExact(Math.max(0, shippedQuantity - accounted));
  }

  private void reconcileInferredFailures(LocalDate from) {
    for (var attempt : attempts) {
      if (attempt.getAuctionDate().isBefore(from)) continue;
      for (var line : attempt.getResultLines()) {
        if (line.isUnconfirmedInferredFailure()) {
          line.reconcileInferredFailure(roundFailureBalance(attempt.getAuctionDate()));
          attempt.recalculateStatus();
        }
      }
    }
  }

  private AuctionAttempt collectedAttempt(LocalDate date) {
    return attempts.stream()
        .filter(existing -> existing.isCollected() && existing.getAuctionDate().equals(date))
        .findFirst()
        .orElseGet(() -> addCollectedAttempt(date));
  }

  private AuctionAttempt addCollectedAttempt(LocalDate date) {
    var later =
        attempts.stream().filter(attempt -> attempt.getAuctionDate().isAfter(date)).toList();
    int attemptNo =
        later.stream()
            .min(AuctionAttempt.CHRONOLOGICAL_ORDER)
            .map(AuctionAttempt::getAttemptNo)
            .orElseGet(() -> resolveAttemptNo(null));
    later.forEach(AuctionAttempt::advanceAttemptNo);
    var created = new AuctionAttempt(date, attemptNo, AuctionAttemptStatus.FAILED, null, null);
    created.markCollected();
    addAttempt(created);
    if (!later.isEmpty()) attempts.sort(AuctionAttempt.CHRONOLOGICAL_ORDER);
    return created;
  }

  /** The reverse of {@link #addCollectedAttempt}: later rounds take their earlier numbers back. */
  private void removeCollectedAttempt(AuctionAttempt attempt) {
    attempts.remove(attempt);
    attempts.stream()
        .filter(later -> later.getAuctionDate().isAfter(attempt.getAuctionDate()))
        .forEach(AuctionAttempt::withdrawAttemptNo);
  }

  private int resolveAttemptNo(Integer attemptNo) {
    if (attemptNo != null) return attemptNo;
    return getAttempts().stream()
            .map(AuctionAttempt::getAttemptNo)
            .max(Integer::compareTo)
            .orElse(0)
        + 1;
  }

  private void validateAttemptNo(LocalDate auctionDate, int attemptNo) {
    boolean duplicate =
        getAttempts().stream()
            .anyMatch(
                attempt ->
                    Objects.equals(attempt.getAttemptNo(), attemptNo)
                        && Objects.equals(attempt.getAuctionDate(), auctionDate));
    if (duplicate) throw new IllegalArgumentException("같은 경매일과 차수의 결과가 이미 등록되어 있습니다.");
  }

  private int addSoldLines(AuctionAttempt attempt, List<AuctionResultLineInput> lines) {
    if (lines == null || lines.isEmpty())
      throw new IllegalArgumentException("낙찰 결과 행을 1개 이상 입력해야 합니다.");
    int soldQuantity = 0;
    for (var line : lines) {
      if (line.unitPrice() < 1) throw new IllegalArgumentException("낙찰 결과 단가는 1원 이상이어야 합니다.");
      attempt.addResultLine(
          new AuctionResultLine(
              attempt.getAuctionDate(),
              normalize(line.auctionGrade()),
              line.quantity(),
              line.unitPrice(),
              soldAmount(line.quantity(), line.unitPrice()),
              normalize(line.note()),
              line.inspectionStatus() == null
                  ? AuctionInspectionStatus.NORMAL
                  : line.inspectionStatus()));
      soldQuantity += line.quantity();
    }
    return soldQuantity;
  }

  private int soldAmount(int quantity, int unitPrice) {
    try {
      return Math.multiplyExact(quantity, unitPrice);
    } catch (ArithmeticException exception) {
      throw new IllegalArgumentException("낙찰 결과 금액은 2,147,483,647원 이하여야 합니다.");
    }
  }

  private String normalize(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }

  private boolean isQuantityBalanced() {
    return (long) soldQuantity + waitingQuantity + returnedQuantity + disposedQuantity
        == shippedQuantity;
  }

  /** A remainder after an auction result may get a follow-up until a farm arrival is recorded. */
  public boolean isFollowUpDecisionChangeAllowed(boolean hasValidArrivals) {
    return isFollowUpDecisionChangeAllowed(attempts, hasValidArrivals);
  }

  private boolean isFollowUpDecisionChangeAllowed(
      List<AuctionAttempt> lotAttempts, boolean hasValidArrivals) {
    return isQuantityBalanced()
        && !hasValidArrivals
        && returnedQuantity == 0
        && waitingQuantity > 0
        && hasResult(lotAttempts);
  }

  public boolean isActualArrivalAllowed() {
    return isQuantityBalanced()
        && followUpMethod == AuctionFollowUpMethod.FARM_RETURN
        && waitingQuantity > 0;
  }

  public int decideFollowUp(
      AuctionFollowUpMethod method,
      boolean hasValidArrivals,
      String worker,
      String reason,
      LocalDateTime at) {
    requireFollowUpDecisionChangeAllowed(hasValidArrivals);
    if (method == null || at == null || reason == null || reason.isBlank())
      throw new IllegalArgumentException("후속 처리 방법과 결정 사유, 시각이 필요합니다.");
    if (!isFollowUpDecisionChangeAllowed(hasValidArrivals))
      throw new ConflictException(
          "AUCTION_FOLLOW_UP_NOT_AVAILABLE", "유찰 잔량을 확인한 뒤 후속 처리를 결정해야 합니다.");
    int previousWaiting = waitingQuantity;
    int quantity = waitingQuantity;
    followUpMethod = method;
    if (method == AuctionFollowUpMethod.AUCTION_DISPOSAL) {
      disposedQuantity = Math.addExact(disposedQuantity, waitingQuantity);
      waitingQuantity = 0;
    }
    recordChange(reason.trim(), worker, null, at, soldQuantity, previousWaiting, returnedQuantity);
    resolveReviews(
        method == AuctionFollowUpMethod.REAUCTION
            ? Set.of(AuctionLotReviewType.INFERRED_RETURN)
            : Set.of(AuctionLotReviewType.INFERRED_RETURN, AuctionLotReviewType.WINDOW_EXPIRED),
        AuctionLotReviewResolution.FOLLOW_UP_DECISION,
        worker,
        reason.trim(),
        at);
    return quantity;
  }

  public void recordActualArrival(int quantity, LocalDate date, String worker, LocalDateTime at) {
    if (!isActualArrivalAllowed())
      throw new ConflictException("AUCTION_ARRIVAL_DECISION_REQUIRED", "농장 반환 결정을 먼저 확인해야 합니다.");
    if (quantity < 1 || quantity > waitingQuantity || date == null || at == null)
      throw new IllegalArgumentException("실제 도착 수량은 반환 대기 잔량 이내이며 도착일이 필요합니다.");
    int previousWaiting = waitingQuantity;
    int previousReturned = returnedQuantity;
    waitingQuantity -= quantity;
    returnedQuantity = Math.addExact(returnedQuantity, quantity);
    returnConfirmedDate = date;
    recordChange("실제 농장 도착", worker, null, at, soldQuantity, previousWaiting, previousReturned);
    resolveReviews(
        Set.of(AuctionLotReviewType.INFERRED_RETURN),
        AuctionLotReviewResolution.ACTUAL_ARRIVAL,
        worker,
        "실제 농장 도착",
        at);
  }

  public void cancelActualArrival(
      int quantity, LocalDate latestValidDate, String worker, String reason, LocalDateTime at) {
    if (followUpMethod != AuctionFollowUpMethod.FARM_RETURN
        || quantity < 1
        || quantity > returnedQuantity)
      throw new IllegalArgumentException("취소할 실제 도착 수량을 확인해야 합니다.");
    int previousWaiting = waitingQuantity;
    int previousReturned = returnedQuantity;
    returnedQuantity -= quantity;
    waitingQuantity = Math.addExact(waitingQuantity, quantity);
    returnConfirmedDate = latestValidDate;
    recordChange(reason, worker, null, at, soldQuantity, previousWaiting, previousReturned);
  }

  public void requireFollowUpDecisionChangeAllowed() {
    requireFollowUpDecisionChangeAllowed(false);
  }

  public void requireFollowUpDecisionChangeAllowed(boolean hasValidArrivals) {
    if (hasValidArrivals || (returnConfirmedDate != null && returnedQuantity > 0))
      throw new ConflictException(
          "AUCTION_FOLLOW_UP_ARRIVAL_EXISTS", "유효한 도착 기록을 먼저 취소한 뒤 후속 처리 결정을 변경해야 합니다.");
  }

  public void adjustQuantities(
      Integer sold,
      Integer waiting,
      Integer returned,
      String worker,
      String memo,
      LocalDateTime changedAt) {
    if (sold == null
        || waiting == null
        || returned == null
        || sold < 0
        || waiting < 0
        || returned < 0) {
      throw new IllegalArgumentException("판매/대기/반환 수량은 0 이상의 값이 필요합니다.");
    }
    if ((long) sold + waiting + returned != shippedQuantity) {
      throw new IllegalArgumentException("판매/대기/반환 수량 합계가 출하 수량과 일치해야 합니다.");
    }
    if (sold.equals(soldQuantity)
        && waiting.equals(waitingQuantity)
        && returned.equals(returnedQuantity)) {
      return;
    }
    if (!isQuantityAdjustmentAllowed()) {
      throw new ConflictException(
          "AUCTION_QUANTITY_ADJUSTMENT_LOCKED", "경매 결과 또는 반환 확인 이력이 있는 출하 품목의 수량은 직접 보정할 수 없습니다.");
    }
    int previousSold = soldQuantity;
    int previousWaiting = waitingQuantity;
    int previousReturned = returnedQuantity;
    soldQuantity = sold;
    waitingQuantity = waiting;
    returnedQuantity = returned;
    recordChange("수량 보정", worker, memo, changedAt, previousSold, previousWaiting, previousReturned);
    resolveReviews(
        Set.of(AuctionLotReviewType.QUANTITY_MISMATCH),
        AuctionLotReviewResolution.QUANTITY_ADJUSTMENT,
        worker,
        memo,
        changedAt);
  }

  public boolean isQuantityAdjustmentAllowed() {
    return isQuantityAdjustmentAllowed(hasRecordedAttempts(attempts));
  }

  /** Rounds that only held cancelled failure inferences do not count as auction history. */
  public static boolean hasRecordedAttempts(List<AuctionAttempt> attempts) {
    return attempts.stream().anyMatch(attempt -> !attempt.isCancelledInference());
  }

  public boolean isQuantityAdjustmentAllowed(boolean hasRecordedAttempts) {
    return !hasRecordedAttempts && returnConfirmedDate == null && followUpMethod == null;
  }

  public boolean hasOpenReview() {
    return reviewItems.stream().anyMatch(AuctionLotReviewItem::isOpen);
  }

  private boolean hasOpenReview(AuctionLotReviewType type) {
    return reviewItems.stream().anyMatch(item -> item.isOpen() && item.getReviewType() == type);
  }

  public List<AuctionLotReviewItem> getOpenReviewItems() {
    return reviewItems.stream().filter(AuctionLotReviewItem::isOpen).toList();
  }

  /**
   * Closes an open review without changing quantities or stage (ADR-005 3.4). The reason is the
   * record of why no business command was needed.
   */
  public AuctionLotReviewItem dismissReview(
      long itemId, String actor, String reason, LocalDateTime at) {
    if (reason == null || reason.isBlank() || at == null)
      throw new IllegalArgumentException("검토 종료 사유와 시각이 필요합니다.");
    var item =
        reviewItems.stream()
            .filter(candidate -> Objects.equals(candidate.getId(), itemId))
            .findFirst()
            .orElseThrow(() -> new NotFoundException("검토 항목을 찾을 수 없습니다."));
    if (!item.isOpen())
      throw new ConflictException("AUCTION_REVIEW_ALREADY_CLOSED", "이미 닫힌 검토 항목입니다.");
    item.dismiss(actor, reason.trim(), at);
    return item;
  }

  /**
   * Progress stage (ADR-005 3.2). {@code AuctionShipmentLotRepositoryImpl} filters with the same
   * conditions; keep the two in step.
   */
  public AuctionLotStage stage(List<AuctionAttempt> lotAttempts) {
    return AuctionLotStage.of(waitingQuantity, followUpMethod, hasResult(lotAttempts));
  }

  /** An unconfirmed failure inference is a guess, not a result. */
  private static boolean hasResult(List<AuctionAttempt> lotAttempts) {
    return lotAttempts.stream()
        .flatMap(attempt -> attempt.getResultLines().stream())
        .anyMatch(line -> !line.isUnconfirmedInferredFailure());
  }

  public List<AuctionLotAction> availableActions(
      List<AuctionAttempt> lotAttempts, boolean hasValidArrivals) {
    var actions = new ArrayList<AuctionLotAction>();
    if (isFollowUpDecisionChangeAllowed(lotAttempts, hasValidArrivals))
      actions.add(AuctionLotAction.DECIDE_FOLLOW_UP);
    if (isActualArrivalAllowed()) actions.add(AuctionLotAction.RECORD_ARRIVAL);
    if (isQuantityAdjustmentAllowed(hasRecordedAttempts(lotAttempts)))
      actions.add(AuctionLotAction.ADJUST_QUANTITY);
    if (hasOpenReview()) actions.add(AuctionLotAction.DISMISS_REVIEW);
    return List.copyOf(actions);
  }

  /**
   * Whether the daily expiry check may open a {@code WINDOW_EXPIRED} item. An item is opened once:
   * the window ends once, so a closed item is never reopened.
   */
  public boolean isWindowExpiryCandidate() {
    return waitingQuantity > 0
        && followUpMethod != AuctionFollowUpMethod.FARM_RETURN
        && followUpMethod != AuctionFollowUpMethod.AUCTION_DISPOSAL
        && reviewItems.stream()
            .noneMatch(item -> item.getReviewType() == AuctionLotReviewType.WINDOW_EXPIRED);
  }

  /**
   * Opens a return-inference review when the auction window ended before {@code today}. Quantities
   * and status stay unchanged; the remainder stays waiting (ADR-005 3.6).
   */
  /** Opens the expiry review when the window has ended; its id is assigned when flushed. */
  public Optional<AuctionLotReviewItem> expireAuctionWindow(
      LocalDate windowEndDate, long ruleVersion, LocalDate today, LocalDateTime at) {
    if (windowEndDate == null || !windowEndDate.isBefore(today) || !isWindowExpiryCandidate())
      return Optional.empty();
    var item = AuctionLotReviewItem.windowExpired(this, windowEndDate, ruleVersion, at);
    reviewItems.add(item);
    return Optional.of(item);
  }

  private void openReview(
      AuctionLotReviewType type,
      AuctionResultLine line,
      String reason,
      String actor,
      LocalDateTime at) {
    boolean exists =
        reviewItems.stream()
            .anyMatch(
                item ->
                    item.getReviewType() == type
                        && (line == null ? item.isOpen() : item.getResultLine() == line));
    if (!exists) reviewItems.add(new AuctionLotReviewItem(this, line, type, reason, actor, at));
  }

  private void resolveReviews(
      Set<AuctionLotReviewType> types,
      AuctionLotReviewResolution resolution,
      String actor,
      String note,
      LocalDateTime at) {
    for (var item : reviewItems) {
      if (item.isOpen() && types.contains(item.getReviewType()))
        item.resolve(resolution, actor, note, at);
    }
  }

  /**
   * Records a quantity change. Status values are no longer kept (ADR-005 P4); older rows keep
   * theirs.
   */
  private void recordChange(
      String reason,
      String worker,
      String memo,
      LocalDateTime changedAt,
      int previousSold,
      int previousWaiting,
      int previousReturned) {
    if (previousSold == soldQuantity
        && previousWaiting == waitingQuantity
        && previousReturned == returnedQuantity) {
      return;
    }
    statusHistory.add(
        new AuctionLotStatusHistory(
            this,
            reason,
            worker,
            memo,
            changedAt,
            previousSold,
            previousWaiting,
            previousReturned));
  }
}
