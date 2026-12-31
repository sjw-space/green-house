package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.repository.AuctionCommandReceiptRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionFollowUpDecisionRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionReturnArrivalRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentRepository;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.CorrectedShipment;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.LotCorrectionState;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.LotHistory;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.RemovedLot;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.ShipmentCorrection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The shipment side of correcting an auction slip. */
@Service
@Transactional(propagation = Propagation.MANDATORY)
@RequiredArgsConstructor
public class AuctionShipmentCorrectionService {

  private final AuctionShipmentRepository shipments;
  private final AuctionShipmentLotRepository lots;
  private final AuctionReturnArrivalRepository arrivals;
  private final AuctionFollowUpDecisionRepository decisions;
  private final AuctionCommandReceiptRepository receipts;

  @Transactional(readOnly = true)
  public List<LotCorrectionState> findStates(Long shipmentId) {
    return states(shipment(shipmentId).getLots());
  }

  public List<LotCorrectionState> lock(Long shipmentId) {
    return states(lots.findAllForUpdateByShipmentId(shipmentId));
  }

  public CorrectedShipment correct(Long shipmentId, ShipmentCorrection correction) {
    var shipment = shipment(shipmentId);
    Map<Long, AuctionShipmentLot> lotsById =
        shipment.getLots().stream()
            .collect(Collectors.toMap(AuctionShipmentLot::getId, Function.identity()));
    var arrived = Set.copyOf(arrivals.findLotIdsWithValidArrivals(lotsById.keySet()));

    var removed =
        correction.removedLotIds().stream()
            .map(
                id -> {
                  var lot = lot(lotsById, id);
                  shipment.removeLot(lot);
                  return removed(lot);
                })
            .toList();
    // A removed lot no longer holds the shipment to its day.
    shipment.correctShipmentDate(correction.shipmentDate());
    for (var change : correction.changes()) {
      var lot = lot(lotsById, change.lotId());
      var next = change.values();
      if (change.renamed())
        lot.correctDescription(next.itemName(), next.varietyName(), next.shipmentGrade());
      if (change.memoChanged()) lot.correctMemo(next.memo());
      lot.correctBoxes(next.boxes());
      lot.correctShippedQuantity(
          next.quantity(),
          arrived.contains(lot.getId()),
          correction.actor(),
          correction.reason(),
          correction.at());
    }
    var added = new LinkedHashMap<Long, AuctionShipmentLot>();
    for (var draft : correction.additions()) {
      var lot = AuctionShipmentCreator.lot(draft);
      shipment.addLot(lot);
      added.put(draft.sourceItemId(), lot);
    }
    // Saving would merge copies of the new lots and leave these without ids.
    shipments.flush();
    var lotIds = new LinkedHashMap<Long, Long>();
    added.forEach((itemId, lot) -> lotIds.put(itemId, lot.getId()));
    return new CorrectedShipment(lotIds, removed);
  }

  private AuctionShipment shipment(Long id) {
    return shipments.findById(id).orElseThrow(() -> new NotFoundException("경매 출하를 찾을 수 없습니다."));
  }

  private static AuctionShipmentLot lot(Map<Long, AuctionShipmentLot> lots, Long id) {
    var lot = lots.get(id);
    if (lot == null) throw new NotFoundException("출하 품목을 찾을 수 없습니다.");
    return lot;
  }

  private List<LotCorrectionState> states(List<AuctionShipmentLot> shipmentLots) {
    if (shipmentLots.isEmpty()) return List.of();
    var ids = shipmentLots.stream().map(AuctionShipmentLot::getId).toList();
    var arrived = Set.copyOf(arrivals.findLotIdsWithValidArrivals(ids));
    // Records of commands and decisions outlive a canceled one, so their lots stay too.
    var referenced = new HashSet<>(arrivals.findReferencedLotIds(ids));
    referenced.addAll(decisions.findReferencedLotIds(ids));
    referenced.addAll(receipts.findReferencedLotIds(ids));
    return shipmentLots.stream()
        .sorted(Comparator.comparing(AuctionShipmentLot::getId))
        .map(
            lot -> {
              boolean recorded = lot.hasRecordedResult();
              return new LotCorrectionState(
                  lot.getId(),
                  lot.getWaitingQuantity(),
                  lot.minimumShippedQuantity(),
                  recorded,
                  lot.resultReleaseBlocker(arrived.contains(lot.getId())).isPresent(),
                  !recorded
                      && lot.getFollowUpMethod() == null
                      && !referenced.contains(lot.getId()));
            })
        .toList();
  }

  private static RemovedLot removed(AuctionShipmentLot lot) {
    return new RemovedLot(
        lot.getId(),
        lot.getVarietyName(),
        lot.getShipmentGrade(),
        lot.getShippedQuantity(),
        Stream.concat(
                lot.getStatusHistory().stream()
                    .map(
                        change ->
                            new LotHistory(
                                change.getChangedAt(),
                                change.getReason(),
                                change.getWorker(),
                                change.getMemo())),
                lot.getReviewItems().stream()
                    .filter(review -> !review.isOpen())
                    .map(
                        review ->
                            new LotHistory(
                                review.getResolvedAt(),
                                review.getReason(),
                                review.getResolvedBy(),
                                review.getResolutionNote())))
            .toList());
  }
}
