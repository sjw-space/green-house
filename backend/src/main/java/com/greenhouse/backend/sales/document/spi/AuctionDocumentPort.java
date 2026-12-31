package com.greenhouse.backend.sales.document.spi;

import com.greenhouse.backend.sales.api.document.SalesPerformanceApi;
import com.greenhouse.backend.sales.api.document.SalesSlipDocumentItem;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Shipment operations required by common documents; no auction aggregate escapes. */
public interface AuctionDocumentPort {
  CreatedShipment create(LocalDate date, Long partnerId, List<LotDraft> drafts);

  boolean existsByAuctionShipmentId(Long shipmentId);

  void deleteDraftShipment(Long shipmentId);

  Set<Long> findNonCancelableShipmentIds(Collection<Long> shipmentIds);

  Map<Long, String> getMarketNames(Collection<Long> shipmentIds);

  Map<Long, SalesSlipDocumentItem.AuctionLot> getLotSummaries(Collection<Long> lotIds);

  List<Long> getShipmentIdsNewestFirst(int page, int size);

  List<Shipment> getShipmentsWithLotsNewestFirst(Collection<Long> shipmentIds);

  /** What a correction may still change on the lots of a shipment, in lot order. */
  List<LotCorrectionState> findCorrectionStates(Long shipmentId);

  /**
   * Locks the lots of a shipment for a correction and returns their current state. Call it before
   * changing the slip, and {@link #correctShipment} in the same transaction.
   */
  List<LotCorrectionState> lockForCorrection(Long shipmentId);

  /** Applies a correction to the shipment. Items of removed lots must already be off the slip. */
  CorrectedShipment correctShipment(Long shipmentId, ShipmentCorrection correction);

  /** Result totals of the lots, grouped by lot and auction date. */
  List<LotResult> findLotResultsByLotIds(Collection<Long> lotIds);

  /** Result totals whose auction date is in the period, grouped by lot and auction date. */
  List<LotResult> findLotResultsByAuctionDate(LocalDate from, LocalDate to);

  /**
   * Auction rounds by lot, in auction order and without cancelled inferences. Lots without a round
   * are left out.
   */
  Map<Long, List<SalesPerformanceApi.AuctionRound>> findRoundsByLotIds(Collection<Long> lotIds);

  /**
   * Gross amount and sold quantity of one lot on one auction date. Sold quantity counts only lines
   * with a positive amount.
   */
  public record LotResult(Long lotId, LocalDate auctionDate, long amount, long soldQuantity) {}

  public record LotDraft(
      Long sourceItemId,
      String itemName,
      String varietyName,
      String shipmentGrade,
      Integer quantity,
      Integer boxes,
      String memo) {
    public LotDraft(
        Long sourceItemId,
        String itemName,
        String varietyName,
        String shipmentGrade,
        Integer quantity) {
      this(sourceItemId, itemName, varietyName, shipmentGrade, quantity, null, null);
    }
  }

  /**
   * @param minimumQuantity the smallest shipped quantity the recorded results still fit in
   * @param resultRecorded a linked result or a confirmed failure exists; inferred ones do not count
   * @param quantityLocked a farm return or disposal already settled the remainder
   * @param removable no auction, follow-up or arrival record would be lost with the lot
   */
  public record LotCorrectionState(
      Long lotId,
      int waitingQuantity,
      int minimumQuantity,
      boolean resultRecorded,
      boolean quantityLocked,
      boolean removable) {}

  /**
   * @param renamed whether the variety or grade was corrected; otherwise the lot keeps its own
   * @param memoChanged whether the item memo was corrected; otherwise the lot keeps its own
   * @param values {@code sourceItemId} is not used
   */
  public record LotChange(Long lotId, boolean renamed, boolean memoChanged, LotDraft values) {}

  public record ShipmentCorrection(
      LocalDate shipmentDate,
      List<LotChange> changes,
      List<Long> removedLotIds,
      List<LotDraft> additions,
      String actor,
      String reason,
      LocalDateTime at) {}

  public record CorrectedShipment(
      Map<Long, Long> lotIdsBySourceItemId, List<RemovedLot> removedLots) {}

  /** A lot taken off a shipment, with the quantity history that is deleted with it. */
  public record RemovedLot(
      Long lotId,
      String varietyName,
      String shipmentGrade,
      Integer shippedQuantity,
      List<LotHistory> history) {}

  public record LotHistory(LocalDateTime changedAt, String reason, String worker, String memo) {}

  public record CreatedShipment(Long id, Map<Long, Long> lotIdsBySourceItemId) {
    public CreatedShipment {
      lotIdsBySourceItemId = Map.copyOf(lotIdsBySourceItemId);
    }
  }

  public record Shipment(
      Long id, LocalDate shipmentDate, Long auctionHouseId, String auctionMarket, List<Lot> lots) {
    public Shipment {
      lots = List.copyOf(lots);
    }
  }

  public record Lot(
      Long id,
      String itemName,
      String varietyName,
      String shipmentGrade,
      Integer shippedQuantity) {}
}
