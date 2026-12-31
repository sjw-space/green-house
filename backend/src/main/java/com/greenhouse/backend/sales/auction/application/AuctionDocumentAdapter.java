package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.sales.api.document.SalesPerformanceApi;
import com.greenhouse.backend.sales.api.document.SalesSlipDocumentItem;
import com.greenhouse.backend.sales.auction.domain.AuctionRoundPolicy;
import com.greenhouse.backend.sales.auction.repository.AuctionAttemptRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionResultLineRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class AuctionDocumentAdapter implements AuctionDocumentPort {
  private static final int IN_CHUNK = 500;
  private final AuctionShipmentCreator creator;
  private final AuctionShipmentLifecycleService lifecycle;
  private final AuctionShipmentCorrectionService corrections;
  private final AuctionDataReader reader;
  private final AuctionProceedsReader proceeds;
  private final AuctionResultLineRepository resultLines;
  private final AuctionAttemptRepository attempts;
  private final AuctionShipmentLotRepository lots;

  public CreatedShipment create(LocalDate date, Long partnerId, List<LotDraft> drafts) {
    return creator.create(date, partnerId, drafts);
  }

  public List<LotCorrectionState> findCorrectionStates(Long shipmentId) {
    return corrections.findStates(shipmentId);
  }

  public List<LotCorrectionState> lockForCorrection(Long shipmentId) {
    return corrections.lock(shipmentId);
  }

  public CorrectedShipment correctShipment(Long shipmentId, ShipmentCorrection correction) {
    return corrections.correct(shipmentId, correction);
  }

  public boolean existsByAuctionShipmentId(Long id) {
    return id != null && !proceeds.findReferencedShipmentIds(List.of(id)).isEmpty();
  }

  public void deleteDraftShipment(Long id) {
    lifecycle.deleteDraftShipment(id);
  }

  public Set<Long> findNonCancelableShipmentIds(Collection<Long> ids) {
    var blocked = new HashSet<>(proceeds.findReferencedShipmentIds(ids));
    blocked.addAll(lifecycle.findNonCancelableShipmentIds(ids));
    return Set.copyOf(blocked);
  }

  public Map<Long, String> getMarketNames(Collection<Long> ids) {
    return reader.getMarketNames(ids);
  }

  public Map<Long, SalesSlipDocumentItem.AuctionLot> getLotSummaries(Collection<Long> ids) {
    return reader.getLotSummaries(ids);
  }

  public List<Long> getShipmentIdsNewestFirst(int page, int size) {
    return reader.getShipmentIdsNewestFirst(page, size);
  }

  public List<Shipment> getShipmentsWithLotsNewestFirst(Collection<Long> ids) {
    return reader.getShipmentsWithLotsNewestFirst(ids);
  }

  public List<LotResult> findLotResultsByLotIds(Collection<Long> lotIds) {
    var ids = List.copyOf(new HashSet<>(lotIds));
    var results = new ArrayList<LotResult>();
    for (int offset = 0; offset < ids.size(); offset += IN_CHUNK)
      results.addAll(
          toLotResults(
              resultLines.sumResultsByLotIds(
                  ids.subList(offset, Math.min(offset + IN_CHUNK, ids.size())))));
    return List.copyOf(results);
  }

  public List<LotResult> findLotResultsByAuctionDate(LocalDate from, LocalDate to) {
    return toLotResults(resultLines.sumResultsByAuctionDate(from, to));
  }

  public Map<Long, List<SalesPerformanceApi.AuctionRound>> findRoundsByLotIds(
      Collection<Long> lotIds) {
    var ids = List.copyOf(new HashSet<>(lotIds));
    var rounds = new HashMap<Long, List<SalesPerformanceApi.AuctionRound>>();
    for (int offset = 0; offset < ids.size(); offset += IN_CHUNK) {
      var chunk = ids.subList(offset, Math.min(offset + IN_CHUNK, ids.size()));
      var attemptsByLot =
          attempts.findAllWithResultLinesByLotIdIn(chunk).stream()
              .collect(Collectors.groupingBy(attempt -> attempt.getShipmentLot().getId()));
      if (attemptsByLot.isEmpty()) continue;
      for (var lot : lots.findShippedQuantitiesByIdIn(attemptsByLot.keySet())) {
        var lotRounds =
            AuctionRoundPolicy.rounds(lot.getShippedQuantity(), attemptsByLot.get(lot.getLotId()));
        if (!lotRounds.isEmpty()) rounds.put(lot.getLotId(), lotRounds);
      }
    }
    return Map.copyOf(rounds);
  }

  private static List<LotResult> toLotResults(List<Object[]> rows) {
    return rows.stream()
        .map(
            row ->
                new LotResult(
                    (Long) row[0],
                    (LocalDate) row[1],
                    ((Number) row[2]).longValue(),
                    ((Number) row[3]).longValue()))
        .toList();
  }
}
