package com.greenhouse.backend.sales.document.application;

import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.LotCorrectionState;
import com.greenhouse.backend.sales.document.spi.DirectDocumentAccountingPort.FinancialSnapshot;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** What can be corrected on a slip now, and why the rest cannot. */
@Schema(name = "SalesSlipCorrectionStateResponse")
public record SalesSlipCorrectionState(
    @Schema(description = "정정 횟수. 정정 요청에 그대로 보낸다") int correctionCount,
    @Schema(description = "비어 있지 않으면 날짜와 품목 값을 정정할 수 없다") List<Blocker> blockers,
    @Schema(description = "전표 메모와 품목 메모를 고칠 수 있는지. 다른 값이 막혀도 완료된 전표면 고칠 수 있다")
        boolean memoCorrectable,
    @Schema(nullable = true, description = "판매일을 고칠 수 없는 이유") Lock dateLock,
    @Schema(nullable = true, description = "품목을 추가할 수 없는 이유") Lock addLock,
    List<Item> items) {

  @Schema(name = "SalesSlipCorrectionBlocker")
  public enum Blocker {
    /** A draft is edited and a canceled slip stays as it is. */
    NOT_COMPLETED,
    /** Money received is allocated to the slip. */
    PAYMENT_ALLOCATED,
    /** A price adjustment or return that was not canceled builds on the recorded values. */
    COMMERCIAL_CHANGE_ACTIVE,
    AMOUNT_REVIEW_REQUIRED,
    SHIPMENT_MISSING
  }

  @Schema(name = "SalesSlipCorrectionLock")
  public enum Lock {
    /** An auction result is linked; release the link first. */
    RESULT_LINKED,
    /** A farm return or disposal already settled the remainder. */
    FOLLOW_UP_SETTLED,
    /** An earlier auction decision or arrival of the lot is kept as a record. */
    HISTORY_RECORDED,
    /** The quantity left an orchid group, so the stock would no longer match. */
    STOCK_ALLOCATED,
    /** Items of a direct sale are corrected, not added or taken off. */
    DIRECT_SALE
  }

  @Schema(name = "SalesSlipCorrectionItemState")
  public record Item(
      long itemId,
      @Schema(description = "경매 결과에 연결된 수량. 수량은 이보다 적게 고칠 수 없다") int linkedQuantity,
      @Schema(nullable = true) Lock quantityLock,
      @Schema(nullable = true) Lock varietyLock,
      @Schema(nullable = true) Lock specLock,
      @Schema(nullable = true) Lock removeLock) {}

  static SalesSlipCorrectionState auction(SalesSlip slip, Map<Long, LotCorrectionState> lots) {
    var items = slip.getItems();
    boolean missing = items.stream().anyMatch(item -> lots.get(lotId(item)) == null);
    if (missing || !slip.isCorrectable())
      return blocked(
          slip, missing && slip.isCorrectable() ? List.of(Blocker.SHIPMENT_MISSING) : List.of());
    Lock dateLock = null;
    if (lots.values().stream().anyMatch(LotCorrectionState::resultRecorded))
      dateLock = Lock.RESULT_LINKED;
    else if (lots.values().stream().anyMatch(LotCorrectionState::quantityLocked))
      dateLock = Lock.FOLLOW_UP_SETTLED;
    return new SalesSlipCorrectionState(
        slip.getCorrectionCount(),
        List.of(),
        true,
        dateLock,
        items.stream().anyMatch(SalesSlipCorrectionState::allocated) ? Lock.STOCK_ALLOCATED : null,
        items.stream().map(item -> auctionItem(item, lots.get(lotId(item)))).toList());
  }

  private static Item auctionItem(SalesSlipItem item, LotCorrectionState lot) {
    Lock linked = lot.resultRecorded() ? Lock.RESULT_LINKED : null;
    Lock stock = allocated(item) ? Lock.STOCK_ALLOCATED : null;
    return new Item(
        item.getId(),
        lot.minimumQuantity(),
        first(stock, lot.quantityLocked() ? Lock.FOLLOW_UP_SETTLED : null),
        first(stock, linked),
        linked,
        first(stock, linked, lot.removable() ? null : Lock.HISTORY_RECORDED));
  }

  static SalesSlipCorrectionState direct(SalesSlip slip, FinancialSnapshot financial) {
    var blockers = new ArrayList<Blocker>();
    if (financial == null
        || financial.reviewRequired()
        || !Objects.equals(financial.partnerId(), slip.getPartnerId())) {
      blockers.add(Blocker.AMOUNT_REVIEW_REQUIRED);
    } else {
      if (financial.allocatedAmount().signum() > 0) blockers.add(Blocker.PAYMENT_ALLOCATED);
      if (financial.hasActiveChanges()) blockers.add(Blocker.COMMERCIAL_CHANGE_ACTIVE);
    }
    if (!slip.isCorrectable() || !blockers.isEmpty()) return blocked(slip, blockers);
    return new SalesSlipCorrectionState(
        slip.getCorrectionCount(),
        List.of(),
        true,
        null,
        Lock.DIRECT_SALE,
        slip.getItems().stream()
            .map(
                item -> {
                  Lock stock = allocated(item) ? Lock.STOCK_ALLOCATED : null;
                  return new Item(item.getId(), 0, stock, stock, null, Lock.DIRECT_SALE);
                })
            .toList());
  }

  private static SalesSlipCorrectionState blocked(SalesSlip slip, List<Blocker> blockers) {
    return new SalesSlipCorrectionState(
        slip.getCorrectionCount(),
        slip.isCorrectable() ? List.copyOf(blockers) : List.of(Blocker.NOT_COMPLETED),
        slip.isCorrectable(),
        null,
        null,
        List.of());
  }

  static boolean isAuction(SalesSlip slip) {
    return slip.getSalesType() == SalesType.AUCTION;
  }

  /** Items of a completed auction slip always have a lot; -1 finds none in older broken data. */
  private static Long lotId(SalesSlipItem item) {
    return item.getAuctionShipmentLotId() == null
        ? Long.valueOf(-1)
        : item.getAuctionShipmentLotId();
  }

  private static boolean allocated(SalesSlipItem item) {
    return !item.getAllocations().isEmpty();
  }

  private static Lock first(Lock... locks) {
    for (var lock : locks) if (lock != null) return lock;
    return null;
  }
}
