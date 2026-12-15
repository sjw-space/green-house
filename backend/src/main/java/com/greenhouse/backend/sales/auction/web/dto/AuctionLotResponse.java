package com.greenhouse.backend.sales.auction.web.dto;

import com.greenhouse.backend.sales.auction.domain.AuctionAttempt;
import com.greenhouse.backend.sales.auction.domain.AuctionAttemptStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionInspectionStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionLotAction;
import com.greenhouse.backend.sales.auction.domain.AuctionLotStage;
import com.greenhouse.backend.sales.auction.domain.AuctionLotStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionLotStatusHistory;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

public record AuctionLotResponse(
    Long id,
    LocalDate shipmentDate,
    String auctionMarket,
    String itemName,
    String varietyName,
    String shipmentGrade,
    Integer boxes,
    Integer shippedQuantity,
    Integer soldQuantity,
    Integer waitingQuantity,
    Integer returnedQuantity,
    Integer returnConfirmableQuantity,
    LocalDate returnConfirmedDate,
    @Schema(description = "수량·결과·후속 결정에서 계산한 진행 단계") AuctionLotStage stage,
    @Schema(
            deprecated = true,
            description = "전환 기간에만 제공한다. 진행 단계는 stage, 검토 여부는 openReviewCount를 쓴다")
        AuctionLotStatus currentStatus,
    LocalDate latestAuctionDate,
    Integer failedCount,
    Integer totalAmount,
    AuctionInspectionStatus inspectionStatus,
    String memo,
    List<AuctionAttemptResponse> attempts,
    List<AuctionStatusHistoryResponse> statusHistory,
    @Schema(nullable = true) Boolean quantityAdjustmentAllowed,
    @Schema(nullable = true, description = "현재 유찰 잔량에 대응하는 최신 경매 시도 식별자") Long followUpAttemptId,
    Integer openReviewCount,
    List<AuctionLotReviewResponse> openReviews,
    List<AuctionLotAction> availableActions) {

  public static AuctionLotResponse from(
      AuctionShipmentLot lot, String auctionMarket, boolean hasValidArrivals) {
    return from(lot, auctionMarket, lot.getAttempts(), lot.getStatusHistory(), hasValidArrivals);
  }

  /** The lot's review items must be loaded; list callers fetch them for the whole page. */
  public static AuctionLotResponse from(
      AuctionShipmentLot lot,
      String auctionMarket,
      List<AuctionAttempt> attempts,
      List<AuctionLotStatusHistory> statusHistory,
      boolean hasValidArrivals) {
    var openReviews = lot.getOpenReviewItems();
    var effectiveAttempts =
        attempts.stream().filter(attempt -> !attempt.isCancelledInference()).toList();
    var lines = attempts.stream().flatMap(attempt -> attempt.getResultLines().stream()).toList();
    var inspection =
        lines.stream()
            .map(line -> line.getInspectionStatus())
            .max(Comparator.comparingInt(Enum::ordinal))
            .orElse(AuctionInspectionStatus.NORMAL);
    return new AuctionLotResponse(
        lot.getId(),
        lot.getShipment().getShipmentDate(),
        auctionMarket,
        lot.getItemName(),
        lot.getVarietyName(),
        lot.getShipmentGrade(),
        lot.getBoxes(),
        lot.getShippedQuantity(),
        lot.getSoldQuantity(),
        lot.getWaitingQuantity(),
        lot.getReturnedQuantity(),
        lot.getReturnConfirmableQuantity(),
        lot.getReturnConfirmedDate(),
        lot.stage(attempts),
        lot.getCurrentStatus(),
        effectiveAttempts.stream()
            .map(attempt -> attempt.getAuctionDate())
            .max(LocalDate::compareTo)
            .orElse(null),
        (int)
            effectiveAttempts.stream()
                .filter(attempt -> attempt.getAttemptStatus().name().contains("FAILED"))
                .count(),
        lines.stream().mapToInt(line -> line.getAmount()).sum(),
        inspection,
        lot.getMemo(),
        numbered(effectiveAttempts),
        statusHistory.stream().map(AuctionStatusHistoryResponse::from).toList(),
        lot.isQuantityAdjustmentAllowed(AuctionShipmentLot.hasRecordedAttempts(attempts)),
        effectiveAttempts.stream()
            .max(AuctionAttempt.CHRONOLOGICAL_ORDER)
            .filter(attempt -> attempt.getAttemptStatus() != AuctionAttemptStatus.RETURN_INFERRED)
            .filter(
                attempt ->
                    attempt.getResultLines().stream()
                        .anyMatch(line -> line.getQuantity() > 0 && line.getAmount() == 0))
            .map(AuctionAttempt::getId)
            .orElse(null),
        openReviews.size(),
        openReviews.stream().map(AuctionLotReviewResponse::from).toList(),
        lot.availableActions(attempts, hasValidArrivals));
  }

  private static List<AuctionAttemptResponse> numbered(List<AuctionAttempt> attempts) {
    var ordered = attempts.stream().sorted(AuctionAttempt.CHRONOLOGICAL_ORDER).toList();
    return IntStream.range(0, ordered.size())
        .mapToObj(index -> AuctionAttemptResponse.from(ordered.get(index), index + 1))
        .toList();
  }
}
