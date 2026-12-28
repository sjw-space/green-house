package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CollectedAuctionAllocation;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLine;
import com.greenhouse.backend.sales.auction.domain.AuctionResultReleaseBlocker;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionNormalization;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionRow;
import com.greenhouse.backend.sales.auction.repository.AuctionProceedsRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionResultLineRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionReturnArrivalRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository.LotShipmentIdRow;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Allocation;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Current;
import com.greenhouse.backend.sales.document.api.AuctionDocumentAmountApi;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * The link between a collected result and its shipment lots: what it holds, whether it can be
 * released, and the release itself. Runs inside the caller's transaction.
 */
@Service
@RequiredArgsConstructor
public class CollectedAuctionConnectionService {

  private final CollectedAuctionResultRepository collected;
  private final AuctionShipmentLotRepository lots;
  private final AuctionResultLineRepository lines;
  private final AuctionReturnArrivalRepository arrivals;
  private final AuctionProceedsRepository proceeds;
  private final AuctionDocumentAmountApi documents;
  private final Clock clock;

  public record ConnectedLot(
      long lotId,
      String varietyName,
      String grade,
      LocalDate shipmentDate,
      @Schema(nullable = true, description = "출하 품목의 경매 전표") Long documentId,
      int quantity) {}

  public record ConnectionBlocker(
      AuctionResultReleaseBlocker reason,
      long lotId,
      @Schema(nullable = true, description = "가장 최근 농장 도착일. RETURN_ARRIVAL에서만 있다")
          LocalDate arrivalDate,
      @Schema(nullable = true, description = "결과가 포함된 경매 대금. PROCEEDS_LINKED에서만 있다")
          Long proceedsId) {}

  public record CollectedAuctionConnection(
      @Schema(description = "연결 판본. 연결 취소와 연결된 줄의 정정 요청에 그대로 보낸다") long revision,
      @Schema(description = "연결을 취소할 수 있는지. false면 blockers에 이유가 있다") boolean releasable,
      @Schema(description = "값 정정 대상인지. blockers가 있으면 먼저 풀어야 저장할 수 있다") boolean correctable,
      List<ConnectionBlocker> blockers,
      List<ConnectedLot> lots) {}

  public record LotQuantityChange(
      long lotId,
      String varietyName,
      String grade,
      int soldBefore,
      int soldAfter,
      int waitingBefore,
      int waitingAfter) {}

  public record DocumentAmountChange(long documentId, long before, long after) {}

  /** Why corrected values cannot be linked to the same lots again. */
  public enum RelinkIssue {
    QUANTITY_EXCEEDED("고친 수량이 출하 품목에 연결할 수 있는 수량보다 많습니다."),
    SPLIT_QUANTITY_CHANGED("여러 출하 품목에 나눠 연결된 줄은 수량을 바꾸면 같은 배분으로 다시 연결할 수 없습니다."),
    SHIPMENT_DATE_BEFORE_LOT("고친 출하일이 연결된 출하 품목의 출하일보다 이릅니다."),
    GRADE_CONFLICT("품명 코드와 등급 표기가 서로 맞지 않습니다.");

    private final String message;

    RelinkIssue(String message) {
      this.message = message;
    }

    ConflictException toException() {
      return new ConflictException("COLLECTED_RESULT_RELINK_BLOCKED", message);
    }
  }

  public record ConnectionChangePreview(
      long revision,
      List<ConnectionBlocker> blockers,
      List<LotQuantityChange> lots,
      List<DocumentAmountChange> documents,
      @Schema(nullable = true, description = "같은 출하 품목에 다시 연결할 수 없는 이유") RelinkIssue relinkIssue) {}

  record ReleasedLine(
      long lotId,
      long lineId,
      long attemptId,
      int attemptNo,
      LocalDate auctionDate,
      String grade,
      int quantity,
      int unitPrice,
      int amount,
      String memo) {}

  record ReleasedLink(
      List<ReleasedLine> lines,
      List<LotQuantityChange> lots,
      List<DocumentAmountChange> documents) {}

  CollectedAuctionConnection describe(Current current, boolean correctable) {
    var allocations = collected.allocations(current.id());
    var linked = linkedLots(allocations);
    var documentIds = documentIds(linked.values());
    var blockers = blockers(allocations, linked.values());
    return new CollectedAuctionConnection(
        current.linkRevision(),
        blockers.isEmpty(),
        correctable,
        blockers,
        allocations.stream()
            .map(
                allocation -> {
                  var lot = linked.get(allocation.lotId());
                  return new ConnectedLot(
                      lot.getId(),
                      lot.getVarietyName(),
                      lot.getShipmentGrade(),
                      lot.getShipment().getShipmentDate(),
                      documentIds.get(lot.getShipment().getId()),
                      allocation.quantity());
                })
            .toList());
  }

  /**
   * Releases the whole link of a locked result and returns the allocations it had. The lots, the
   * auction history, the slip amounts and the record of the release change together.
   */
  List<Allocation> release(Current current, String actor, String reason, boolean forCorrection) {
    var allocations = collected.allocations(current.id());
    var lotIds = allocations.stream().map(Allocation::lotId).toList();
    // The same order as linking: partner, slip, then lots. The partner lock also keeps the result
    // lines out of new auction proceeds.
    var targets = documents.lockForLots(lotIds);
    var locked =
        lotIds.stream()
            .map(
                id ->
                    lots.findRefreshedForUpdateById(id)
                        .orElseThrow(() -> new NotFoundException("출하 품목을 찾을 수 없습니다.")))
            .toList();
    if (!blockers(allocations, locked).isEmpty())
      throw new ConflictException(
          "COLLECTED_RESULT_RELEASE_BLOCKED", "후속 처리나 경매 대금이 연결돼 있어 지금은 연결을 취소할 수 없습니다.");

    var at = TimeConfig.utcNow(clock);
    var amountsBefore =
        targets.stream().map(target -> lines.sumGrossAmountByLotIds(target.lotIds())).toList();
    var quantities = new QuantitySnapshot(locked);
    var released = releasedLines(allocations);
    collected.deleteAllocations(current.id());
    releaseFromLots(allocations, byId(locked), actor, reason);
    lots.flush();
    var amountChanges = new ArrayList<DocumentAmountChange>();
    for (int index = 0; index < targets.size(); index++) {
      var target = targets.get(index);
      long after = lines.sumGrossAmountByLotIds(target.lotIds());
      documents.updateGrossAmount(target.documentId(), after);
      amountChanges.add(
          new DocumentAmountChange(target.documentId(), amountsBefore.get(index), after));
    }
    collected.unlink(
        current,
        at,
        actor,
        reason,
        forCorrection,
        new ReleasedLink(released, quantities.changes(), amountChanges));
    return allocations;
  }

  /**
   * What a release, or a release followed by linking {@code corrected} to the same lots, would
   * change. It runs the same domain steps on entities of a read-only transaction, which are never
   * written.
   *
   * @param corrected values to link again, or null to only release
   */
  ConnectionChangePreview preview(
      Current current, CollectedAuctionRow corrected, boolean varietySuffix) {
    if (!TransactionSynchronizationManager.isCurrentTransactionReadOnly())
      throw new IllegalStateException("A link change is previewed in a read-only transaction.");
    var allocations = collected.allocations(current.id());
    var linked = linkedLots(allocations);
    var blockers = blockers(allocations, linked.values());
    if (!blockers.isEmpty())
      return new ConnectionChangePreview(
          current.linkRevision(), blockers, List.of(), List.of(), null);
    var amounts = new HashMap<Long, Long>();
    for (var line : linkedLines(allocations))
      amounts.merge(
          line.getAuctionAttempt().getShipmentLot().getId(), -(long) line.getAmount(), Long::sum);
    var documentsBefore = documentAmounts(linked.values());
    var quantities = new QuantitySnapshot(linked.values());
    releaseFromLots(allocations, linked, null, null);
    if (corrected != null) {
      var issue = relinkIssue(corrected, allocations, linked, varietySuffix);
      if (issue == null) {
        try {
          for (var allocation : relinkAllocations(corrected, allocations)) {
            var line =
                linked
                    .get(allocation.lotId())
                    .recordCorrectedCollectedResult(
                        corrected.auctionDate(),
                        allocation.quantity(),
                        corrected.unitPrice() == null ? 0 : corrected.unitPrice().intValue(),
                        corrected.grade(),
                        null,
                        TimeConfig.utcNow(clock));
            amounts.merge(allocation.lotId(), (long) line.getAmount(), Long::sum);
          }
        } catch (ConflictException exceeded) {
          issue = RelinkIssue.QUANTITY_EXCEEDED;
        }
      }
      if (issue != null)
        return new ConnectionChangePreview(
            current.linkRevision(), List.of(), List.of(), List.of(), issue);
    }
    return new ConnectionChangePreview(
        current.linkRevision(),
        List.of(),
        quantities.changes(),
        documentsBefore.stream()
            .map(
                document ->
                    new DocumentAmountChange(
                        document.documentId(),
                        document.amount(),
                        document.amount()
                            + document.lotIds().stream()
                                .mapToLong(lotId -> amounts.getOrDefault(lotId, 0L))
                                .sum()))
            .toList(),
        null);
  }

  private record DocumentAmount(long documentId, List<Long> lotIds, long amount) {}

  private List<DocumentAmount> documentAmounts(Collection<AuctionShipmentLot> linked) {
    var documentIds = documentIds(linked);
    var lotIds =
        lots.findLotShipmentIds(documentIds.keySet()).stream()
            .collect(
                Collectors.groupingBy(
                    LotShipmentIdRow::getShipmentId,
                    TreeMap::new,
                    Collectors.mapping(LotShipmentIdRow::getLotId, Collectors.toList())));
    return lotIds.entrySet().stream()
        .map(
            shipment ->
                new DocumentAmount(
                    documentIds.get(shipment.getKey()),
                    shipment.getValue(),
                    lines.sumGrossAmountByLotIds(shipment.getValue())))
        .toList();
  }

  /**
   * The allocations that link corrected values to the lots a result was just released from.
   *
   * @throws ConflictException when they no longer fit those lots
   */
  List<CollectedAuctionAllocation> requireRelink(
      CollectedAuctionRow corrected, List<Allocation> previous, boolean varietySuffix) {
    var targets =
        lots.findAllById(previous.stream().map(Allocation::lotId).toList()).stream()
            .collect(Collectors.toMap(AuctionShipmentLot::getId, Function.identity()));
    var issue = relinkIssue(corrected, previous, targets, varietySuffix);
    if (issue != null) throw issue.toException();
    return relinkAllocations(corrected, previous);
  }

  private static RelinkIssue relinkIssue(
      CollectedAuctionRow corrected,
      List<Allocation> previous,
      Map<Long, AuctionShipmentLot> targets,
      boolean varietySuffix) {
    if (CollectedAuctionNormalization.compare(corrected, corrected.memo(), varietySuffix)
        .conflictingGrade()) return RelinkIssue.GRADE_CONFLICT;
    if (corrected.shipmentDate() != null
        && targets.values().stream()
            .anyMatch(lot -> lot.getShipment().getShipmentDate().isAfter(corrected.shipmentDate())))
      return RelinkIssue.SHIPMENT_DATE_BEFORE_LOT;
    if (previous.size() > 1
        && previous.stream().mapToLong(Allocation::quantity).sum() != corrected.quantity())
      return RelinkIssue.SPLIT_QUANTITY_CHANGED;
    return null;
  }

  private static List<CollectedAuctionAllocation> relinkAllocations(
      CollectedAuctionRow corrected, List<Allocation> previous) {
    if (previous.size() == 1)
      return List.of(
          new CollectedAuctionAllocation(
              previous.getFirst().lotId(), corrected.quantity().intValue()));
    return previous.stream()
        .map(
            allocation -> new CollectedAuctionAllocation(allocation.lotId(), allocation.quantity()))
        .toList();
  }

  private List<ConnectionBlocker> blockers(
      List<Allocation> allocations, Collection<AuctionShipmentLot> linked) {
    var arrived =
        Set.copyOf(
            arrivals.findLotIdsWithValidArrivals(
                linked.stream().map(AuctionShipmentLot::getId).toList()));
    var blockers = new ArrayList<ConnectionBlocker>();
    for (var lot : linked) {
      lot.resultReleaseBlocker(arrived.contains(lot.getId()))
          .ifPresent(
              reason ->
                  blockers.add(
                      new ConnectionBlocker(
                          reason,
                          lot.getId(),
                          reason == AuctionResultReleaseBlocker.RETURN_ARRIVAL
                              ? lot.getReturnConfirmedDate()
                              : null,
                          null)));
    }
    var lotByLine =
        allocations.stream().collect(Collectors.toMap(Allocation::lineId, Allocation::lotId));
    for (var reference : proceeds.findReferencesByResultLineIds(lotByLine.keySet()))
      blockers.add(
          new ConnectionBlocker(
              AuctionResultReleaseBlocker.PROCEEDS_LINKED,
              lotByLine.get(reference.getResultLineId()),
              null,
              reference.getProceedsId()));
    return List.copyOf(blockers);
  }

  private void releaseFromLots(
      List<Allocation> allocations,
      Map<Long, AuctionShipmentLot> linked,
      String actor,
      String reason) {
    // Arrivals were just checked with the other blockers, under the same locks when saving.
    for (var allocation : allocations)
      linked
          .get(allocation.lotId())
          .releaseCollectedResult(
              allocation.lineId(), false, actor, reason, TimeConfig.utcNow(clock));
  }

  private List<ReleasedLine> releasedLines(List<Allocation> allocations) {
    return linkedLines(allocations).stream()
        .map(
            line ->
                new ReleasedLine(
                    line.getAuctionAttempt().getShipmentLot().getId(),
                    line.getId(),
                    line.getAuctionAttempt().getId(),
                    line.getAuctionAttempt().getAttemptNo(),
                    line.getAuctionDate(),
                    line.getAuctionGrade(),
                    line.getQuantity(),
                    line.getUnitPrice(),
                    line.getAmount(),
                    line.getNote()))
        .toList();
  }

  private Map<Long, AuctionShipmentLot> linkedLots(List<Allocation> allocations) {
    return byId(
        linkedLines(allocations).stream()
            .map(line -> line.getAuctionAttempt().getShipmentLot())
            .toList());
  }

  private List<AuctionResultLine> linkedLines(List<Allocation> allocations) {
    return lines.findAllWithLotByIdIn(allocations.stream().map(Allocation::lineId).toList());
  }

  private static Map<Long, AuctionShipmentLot> byId(Collection<AuctionShipmentLot> values) {
    return values.stream().collect(Collectors.toMap(AuctionShipmentLot::getId, lot -> lot));
  }

  private Map<Long, Long> documentIds(Collection<AuctionShipmentLot> values) {
    return documents.findDocumentIdsByShipmentIds(
        values.stream().map(lot -> lot.getShipment().getId()).distinct().toList());
  }

  /** Lot quantities before a change, compared with the lots as they are when asked. */
  private static final class QuantitySnapshot {
    private record Before(AuctionShipmentLot lot, int sold, int waiting) {}

    private final List<Before> before;

    QuantitySnapshot(Collection<AuctionShipmentLot> values) {
      before =
          values.stream()
              .map(lot -> new Before(lot, lot.getSoldQuantity(), lot.getWaitingQuantity()))
              .toList();
    }

    List<LotQuantityChange> changes() {
      return before.stream()
          .map(
              item ->
                  new LotQuantityChange(
                      item.lot().getId(),
                      item.lot().getVarietyName(),
                      item.lot().getShipmentGrade(),
                      item.sold(),
                      item.lot().getSoldQuantity(),
                      item.waiting(),
                      item.lot().getWaitingQuantity()))
          .toList();
    }
  }
}
