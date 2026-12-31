package com.greenhouse.backend.sales.document.application;

import com.greenhouse.backend.audit.domain.AuditAction;
import com.greenhouse.backend.common.api.PageRequests;
import com.greenhouse.backend.common.api.PageResponse;
import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.SalesSlipDocument;
import com.greenhouse.backend.sales.document.application.SalesSlipCorrectionPlan.Issue;
import com.greenhouse.backend.sales.document.application.SalesSlipCorrectionPlan.Row;
import com.greenhouse.backend.sales.document.application.SalesSlipCorrectionState.Blocker;
import com.greenhouse.backend.sales.document.application.command.SalesSlipCorrectionCommand;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipCorrection;
import com.greenhouse.backend.sales.document.domain.SalesSlipCorrectionChange;
import com.greenhouse.backend.sales.document.domain.SalesSlipCorrectionChange.Field;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.document.repository.SalesSlipCorrectionRepository;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.LotChange;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.LotCorrectionState;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.RemovedLot;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.ShipmentCorrection;
import com.greenhouse.backend.sales.document.spi.DirectDocumentAccountingPort;
import com.greenhouse.backend.sales.document.spi.DirectDocumentAccountingPort.QuotedPrices;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Corrects a completed slip that was entered wrong, and keeps what was corrected and why. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SalesSlipCorrectionService {
  private static final Set<Field> LOT_DESCRIPTION = Set.of(Field.VARIETY, Field.SPEC);
  private static final Set<Field> LOT_FIELDS =
      Set.of(Field.VARIETY, Field.SPEC, Field.BOXES, Field.QUANTITY, Field.ITEM_MEMO);

  private final SalesSlipRepository slips;
  private final SalesSlipCorrectionRepository corrections;
  private final SalesSlipAggregateLoader loader;
  private final AuctionDocumentPort shipments;
  private final DirectDocumentAccountingPort accounting;
  private final SalesSlipDirectTerms directTerms;
  private final VarietySearchApi varieties;
  private final SalesSlipAuditSupport audit;
  private final SalesSlipDocumentAssembler documents;
  private final Clock clock;

  @Schema(name = "SalesSlipCorrectionPreviewResponse")
  public record Preview(
      @Schema(description = "비어 있지 않으면 이 정정을 저장할 수 없고 나머지 값은 비어 있다") List<Blocker> blockers,
      @Schema(description = "이대로는 저장할 수 없는 이유") List<Issue> issues,
      List<SalesSlipCorrectionChange> changes,
      @Schema(nullable = true, description = "메모만 바뀌면 null") Effect effect) {}

  @Schema(name = "SalesSlipCorrectionEffect")
  public record Effect(
      long quantityBefore,
      long quantityAfter,
      @Schema(description = "수량을 고친 경매 품목의 대기 수량") List<WaitingChange> waiting,
      @Schema(description = "일반 판매 품목의 금액. 요청 품목 순서") List<ItemAmount> amounts,
      long totalAmountBefore,
      long totalAmountAfter,
      @Schema(nullable = true, description = "거래처 미수 잔액의 변화. 일반 판매만 있다") Long receivableChange,
      @Schema(nullable = true) LocalDate expectedPaymentDateBefore,
      @Schema(nullable = true) LocalDate expectedPaymentDateAfter) {}

  @Schema(name = "SalesSlipCorrectionWaitingChange")
  public record WaitingChange(
      long itemId, String itemName, @Schema(nullable = true) String spec, int before, int after) {}

  @Schema(name = "SalesSlipCorrectionItemAmount")
  public record ItemAmount(long itemId, long before, long after) {}

  @Schema(name = "SalesSlipCorrectionRecordResponse")
  public record Record(
      int correctionNo,
      @Schema(description = "정정한 시각(농장 시간)") LocalDateTime correctedAt,
      @Schema(nullable = true) String correctedBy,
      String reason,
      List<SalesSlipCorrectionChange> changes) {}

  public SalesSlipCorrectionState state(Long id) {
    var slip = slip(id);
    return state(slip, lotStates(slip));
  }

  public Preview preview(Long id, SalesSlipCorrectionCommand command) {
    var slip = slip(id);
    var lots = lotStates(slip);
    var state = state(slip, lots);
    if (!state.memoCorrectable()) return new Preview(state.blockers(), List.of(), List.of(), null);
    var plan = plan(slip, state, command);
    if (plan.onlyMemos()) return new Preview(List.of(), plan.issues(), plan.changes(), null);
    if (!state.blockers().isEmpty())
      return new Preview(state.blockers(), List.of(), List.of(), null);
    return new Preview(
        List.of(), plan.issues(), plan.changes(), effect(slip, plan, quote(plan), lots));
  }

  public PageResponse<Record> history(Long id, int page, int size) {
    PageRequests.validate(page, size);
    slip(id);
    var found =
        corrections.findBySalesSlipIdOrderByCorrectionNoDesc(id, PageRequests.clamped(page, size));
    return PageResponse.from(
        found.map(
            row ->
                new Record(
                    row.getCorrectionNo(),
                    TimeConfig.toFarmTime(row.getCorrectedAt()),
                    row.getCorrectedBy(),
                    row.getReason(),
                    row.getChanges())));
  }

  /** The farm's own note, so it needs no reason and never waits for the slip to be correctable. */
  @Transactional
  public SalesSlipDocument updateInternalMemo(Long id, String memo) {
    var slip = loader.getForUpdate(id);
    var before = audit.snapshot(slip);
    slip.updateInternalMemo(SalesTextNormalizer.normalize(memo));
    var after = audit.snapshot(slip);
    if (!before.equals(after)) {
      slips.flush();
      audit.record(AuditAction.UPDATED, slip, before, after);
    }
    return documents.assemble(slip);
  }

  @Transactional
  public SalesSlipDocument correct(
      Long id, SalesSlipCorrectionCommand command, String reason, String actor) {
    var slip = loader.getForUpdate(id);
    boolean auction = SalesSlipCorrectionState.isAuction(slip);
    var lots =
        auction && slip.getAuctionShipmentId() != null
            ? byLotId(shipments.lockForCorrection(slip.getAuctionShipmentId()))
            : Map.<Long, LotCorrectionState>of();
    var state = state(slip, lots);
    if (!state.memoCorrectable()) throw blocked(message(state.blockers().getFirst()));
    var plan = plan(slip, state, command);
    if (!state.blockers().isEmpty() && !plan.onlyMemos())
      throw blocked(message(state.blockers().getFirst()));
    if (!plan.issues().isEmpty()) throw blocked(message(plan.issues().getFirst()));
    if (plan.changes().isEmpty()) throw new IllegalArgumentException("바뀐 값이 없습니다.");

    var before = audit.snapshot(slip);
    var at = TimeConfig.utcNow(clock);
    slip.correctMemo(plan.memo());
    slip.updateInternalMemo(plan.internalMemo());
    List<RemovedLot> removedLots = List.of();
    if (auction && state.blockers().isEmpty()) {
      // The lots keep a copy of the item memos.
      removedLots = correctAuction(slip, plan, quote(plan), actor, reason.trim(), at);
    } else if (plan.onlyMemos()) {
      // Money may already rest on this slip, so its amounts are not written again.
      plan.rows().forEach(row -> row.item().correctMemo(row.memo()));
    } else {
      correctDirect(slip, plan, quote(plan));
    }
    int number = slip.countCorrection();
    slips.flush();
    corrections.saveAndFlush(
        new SalesSlipCorrection(id, number, at, actor, reason, plan.changes(), removedLots));
    audit.record(AuditAction.UPDATED, slip, before, audit.snapshot(slip));
    return documents.assemble(slip);
  }

  private void correctDirect(SalesSlip slip, SalesSlipCorrectionPlan plan, QuotedPrices quote) {
    var expectedPaymentDate = expectedPaymentDate(slip, plan);
    slip.correctSaleDate(plan.saleDate());
    applyItems(plan, quote);
    directTerms.store(slip, quote.totalAmount(), expectedPaymentDate);
    directTerms.updateReceivable(slip.getPartnerId());
  }

  private List<RemovedLot> correctAuction(
      SalesSlip slip,
      SalesSlipCorrectionPlan plan,
      QuotedPrices quote,
      String actor,
      String reason,
      LocalDateTime at) {
    slip.correctSaleDate(plan.saleDate());
    var removedLotIds =
        plan.removed().stream().map(SalesSlipItem::getAuctionShipmentLotId).toList();
    applyItems(plan, quote);
    var added = new ArrayList<SalesSlipItem>();
    for (var row : plan.rows()) {
      if (!row.isNew()) continue;
      var item =
          new SalesSlipItem(
              null,
              row.itemName(),
              row.genus(),
              row.spec(),
              row.quantity(),
              row.unitPrice(),
              row.memo(),
              row.unit(),
              row.boxes());
      item.assignVariety(row.varietyId());
      slip.addCorrectedItem(item);
      added.add(item);
    }
    plan.removed().forEach(slip::removeCorrectedItem);
    // New lots need the ids of their items, and removed lots must no longer be referenced.
    slips.flush();
    var corrected =
        shipments.correctShipment(
            slip.getAuctionShipmentId(),
            new ShipmentCorrection(
                plan.saleDate(),
                plan.rows().stream()
                    .filter(
                        row ->
                            !row.isNew() && row.changed().stream().anyMatch(LOT_FIELDS::contains))
                    .map(
                        row ->
                            new LotChange(
                                row.item().getAuctionShipmentLotId(),
                                row.changed().stream().anyMatch(LOT_DESCRIPTION::contains),
                                row.changed().contains(Field.ITEM_MEMO),
                                SalesSlipOutboundService.lotDraft(row.item())))
                    .toList(),
                removedLotIds,
                added.stream().map(SalesSlipOutboundService::lotDraft).toList(),
                actor,
                reason,
                at));
    added.forEach(
        item -> item.assignAuctionShipmentLot(corrected.lotIdsBySourceItemId().get(item.getId())));
    return corrected.removedLots();
  }

  private static void applyItems(SalesSlipCorrectionPlan plan, QuotedPrices quote) {
    for (int index = 0; index < plan.rows().size(); index++) {
      var row = plan.rows().get(index);
      if (row.isNew() || row.changed().isEmpty()) continue;
      var item = row.item();
      if (row.changed().contains(Field.VARIETY)) item.assignVariety(row.varietyId());
      item.updateDetails(
          row.itemName(),
          row.genus(),
          row.spec(),
          row.quantity(),
          row.unitPrice(),
          quote.prices().get(index).amount(),
          row.memo(),
          row.unit(),
          row.boxes());
    }
  }

  private SalesSlipCorrectionPlan plan(
      SalesSlip slip, SalesSlipCorrectionState state, SalesSlipCorrectionCommand command) {
    var ids = SalesSlipCorrectionPlan.varietyIds(slip, command);
    return SalesSlipCorrectionPlan.of(
        slip, state, command, ids.isEmpty() ? List.of() : varieties.findOptionsByIds(ids));
  }

  private QuotedPrices quote(SalesSlipCorrectionPlan plan) {
    return accounting.quotePrices(
        plan.rows().stream()
            .map(
                row ->
                    new DirectDocumentAccountingPort.Price(null, row.quantity(), row.unitPrice()))
            .toList());
  }

  private Effect effect(
      SalesSlip slip,
      SalesSlipCorrectionPlan plan,
      QuotedPrices quote,
      Map<Long, LotCorrectionState> lots) {
    boolean auction = SalesSlipCorrectionState.isAuction(slip);
    var waiting = new ArrayList<WaitingChange>();
    var amounts = new ArrayList<ItemAmount>();
    for (int index = 0; index < plan.rows().size(); index++) {
      var row = plan.rows().get(index);
      if (row.isNew()) continue;
      var item = row.item();
      if (!auction)
        amounts.add(
            new ItemAmount(item.getId(), item.getAmount(), quote.prices().get(index).amount()));
      else if (row.changed().contains(Field.QUANTITY)) {
        int current = lots.get(item.getAuctionShipmentLotId()).waitingQuantity();
        waiting.add(
            new WaitingChange(
                item.getId(),
                row.itemName(),
                row.spec(),
                current,
                Math.max(0, current + row.quantity() - item.getQuantity())));
      }
    }
    long total = slip.getTotalAmount();
    long totalAfter = auction ? total : quote.totalAmount();
    return new Effect(
        slip.getItems().stream().mapToLong(SalesSlipItem::getQuantity).sum(),
        plan.rows().stream().mapToLong(Row::quantity).sum(),
        List.copyOf(waiting),
        List.copyOf(amounts),
        total,
        totalAfter,
        auction ? null : totalAfter - total,
        auction ? null : slip.getExpectedPaymentDate(),
        auction ? null : expectedPaymentDate(slip, plan));
  }

  /** The agreed day follows the sale date; it stays when the sale date does. */
  private LocalDate expectedPaymentDate(SalesSlip slip, SalesSlipCorrectionPlan plan) {
    return plan.saleDate().equals(slip.getSaleDate())
        ? slip.getExpectedPaymentDate()
        : accounting.calculate(slip.getPartnerId(), plan.saleDate());
  }

  private SalesSlipCorrectionState state(SalesSlip slip, Map<Long, LotCorrectionState> lots) {
    return SalesSlipCorrectionState.isAuction(slip)
        ? SalesSlipCorrectionState.auction(slip, lots)
        : SalesSlipCorrectionState.direct(
            slip, accounting.findFinancials(List.of(slip.getId())).get(slip.getId()));
  }

  private Map<Long, LotCorrectionState> lotStates(SalesSlip slip) {
    return !SalesSlipCorrectionState.isAuction(slip) || slip.getAuctionShipmentId() == null
        ? Map.of()
        : byLotId(shipments.findCorrectionStates(slip.getAuctionShipmentId()));
  }

  private static Map<Long, LotCorrectionState> byLotId(List<LotCorrectionState> lots) {
    return lots.stream()
        .collect(
            Collectors.toMap(
                LotCorrectionState::lotId,
                Function.identity(),
                (first, second) -> first,
                LinkedHashMap::new));
  }

  private SalesSlip slip(Long id) {
    return slips.findById(id).orElseThrow(() -> new NotFoundException("판매 전표를 찾을 수 없습니다."));
  }

  private static ConflictException blocked(String message) {
    return new ConflictException("SALES_SLIP_CORRECTION_BLOCKED", message);
  }

  private static String message(Blocker blocker) {
    return switch (blocker) {
      case NOT_COMPLETED -> "완료된 전표만 정정할 수 있습니다.";
      case PAYMENT_ALLOCATED -> "입금이 배분된 전표는 정정할 수 없습니다. 입금 배분을 먼저 취소해야 합니다.";
      case COMMERCIAL_CHANGE_ACTIVE -> "가격 조정·반품이 있는 전표는 정정할 수 없습니다. 먼저 취소해야 합니다.";
      case AMOUNT_REVIEW_REQUIRED -> "거래금액과 수납 배분의 확인이 필요한 전표는 정정할 수 없습니다.";
      case SHIPMENT_MISSING -> "경매 출하 기록을 찾을 수 없어 정정할 수 없습니다.";
    };
  }

  private static String message(Issue issue) {
    return switch (issue.code()) {
      case DATE_LOCKED -> "경매 결과가 연결된 전표의 날짜는 연결을 먼저 취소해야 고칠 수 있습니다.";
      case ADD_LOCKED -> "이 전표에는 품목을 추가할 수 없습니다.";
      case REMOVE_LOCKED -> "경매 결과·후속 처리 기록이 있거나 난 묶음에서 나간 품목은 뺄 수 없습니다.";
      case VARIETY_LOCKED -> "경매 결과가 연결됐거나 난 묶음에서 나간 품목의 품종은 고칠 수 없습니다.";
      case SPEC_LOCKED -> "경매 결과가 연결된 품목의 규격은 연결을 먼저 취소해야 고칠 수 있습니다.";
      case QUANTITY_LOCKED -> "난 묶음에서 나갔거나 후속 처리가 끝난 품목의 수량은 고칠 수 없습니다.";
      case QUANTITY_BELOW_LINKED ->
          "수량은 이미 연결된 %d개보다 적을 수 없습니다.".formatted(issue.minimumQuantity());
    };
  }
}
