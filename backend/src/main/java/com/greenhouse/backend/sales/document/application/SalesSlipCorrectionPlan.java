package com.greenhouse.backend.sales.document.application;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.document.application.SalesSlipCorrectionState.Lock;
import com.greenhouse.backend.sales.document.application.command.SalesSlipCorrectionCommand;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipCorrectionChange;
import com.greenhouse.backend.sales.document.domain.SalesSlipCorrectionChange.Field;
import com.greenhouse.backend.sales.document.domain.SalesSlipCorrectionChange.Kind;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Compares a slip with its corrected values: what changes and what is not allowed to. Preview and
 * save read the same plan; it changes nothing itself.
 */
record SalesSlipCorrectionPlan(
    LocalDate saleDate,
    String memo,
    String internalMemo,
    List<Row> rows,
    List<SalesSlipItem> removed,
    List<SalesSlipCorrectionChange> changes,
    List<Issue> issues) {

  /**
   * @param item the current item, or null for a new one
   */
  record Row(
      SalesSlipItem item,
      Long varietyId,
      String itemName,
      String genus,
      String spec,
      Integer unit,
      Integer boxes,
      int quantity,
      int unitPrice,
      String memo,
      Set<Field> changed) {
    boolean isNew() {
      return item == null;
    }
  }

  @Schema(name = "SalesSlipCorrectionIssueCode")
  enum IssueCode {
    DATE_LOCKED,
    ADD_LOCKED,
    REMOVE_LOCKED,
    VARIETY_LOCKED,
    SPEC_LOCKED,
    QUANTITY_LOCKED,
    QUANTITY_BELOW_LINKED
  }

  @Schema(name = "SalesSlipCorrectionIssue")
  record Issue(
      IssueCode code,
      @Schema(nullable = true, description = "요청 품목의 순서(0부터). 날짜와 뺀 품목이면 null") Integer itemIndex,
      @Schema(nullable = true) Long itemId,
      @Schema(nullable = true, description = "고칠 수 없는 이유. QUANTITY_BELOW_LINKED이면 null") Lock lock,
      @Schema(nullable = true, description = "QUANTITY_BELOW_LINKED에서 고칠 수 있는 가장 적은 수량")
          Integer minimumQuantity) {}

  private static final Set<Field> MEMOS = EnumSet.of(Field.SLIP_MEMO, Field.ITEM_MEMO);

  /** A memo has no effect on quantities or amounts, so what blocks those does not block it. */
  boolean onlyMemos() {
    return changes.stream()
        .allMatch(change -> change.kind() == Kind.CHANGED && MEMOS.contains(change.field()));
  }

  static Set<Long> varietyIds(SalesSlip slip, SalesSlipCorrectionCommand command) {
    var current =
        slip.getItems().stream().map(SalesSlipItem::getVarietyId).collect(Collectors.toSet());
    return command.items().stream()
        .filter(input -> input.itemId() == null || !current.contains(input.varietyId()))
        .map(SalesSlipCorrectionCommand.Item::varietyId)
        .filter(Objects::nonNull)
        .collect(Collectors.toSet());
  }

  static SalesSlipCorrectionPlan of(
      SalesSlip slip,
      SalesSlipCorrectionState state,
      SalesSlipCorrectionCommand command,
      Collection<VarietySearchApi.Option> varieties) {
    if (command.correctionCount() != state.correctionCount())
      throw new ConflictException(
          "SALES_SLIP_CORRECTION_STALE", "그 사이 전표가 정정되었습니다. 다시 열어 확인해 주세요.");
    var varietiesById =
        varieties.stream()
            .collect(Collectors.toMap(VarietySearchApi.Option::id, Function.identity()));
    var itemsById =
        slip.getItems().stream()
            .collect(Collectors.toMap(SalesSlipItem::getId, Function.identity()));
    var locks =
        state.items().stream()
            .collect(Collectors.toMap(SalesSlipCorrectionState.Item::itemId, Function.identity()));
    var changes = new ArrayList<SalesSlipCorrectionChange>();
    var issues = new ArrayList<Issue>();
    if (!command.saleDate().equals(slip.getSaleDate())) {
      changes.add(
          new SalesSlipCorrectionChange(
              Kind.CHANGED,
              null,
              null,
              null,
              Field.SALE_DATE,
              slip.getSaleDate().toString(),
              command.saleDate().toString()));
      if (state.dateLock() != null)
        issues.add(new Issue(IssueCode.DATE_LOCKED, null, null, state.dateLock(), null));
    }

    String memo = SalesTextNormalizer.normalize(command.memo());
    String currentMemo = SalesTextNormalizer.normalize(slip.getMemo());
    if (!Objects.equals(memo, currentMemo))
      changes.add(
          new SalesSlipCorrectionChange(
              Kind.CHANGED, null, null, null, Field.SLIP_MEMO, currentMemo, memo));

    boolean auction = SalesSlipCorrectionState.isAuction(slip);
    var kept = new HashSet<Long>();
    var rows = new ArrayList<Row>();
    for (int index = 0; index < command.items().size(); index++) {
      var input = command.items().get(index);
      if (auction && input.unitPrice() != null)
        throw new IllegalArgumentException("경매 전표의 단가는 낙찰 결과로 정해지므로 고칠 수 없습니다.");
      if (input.itemId() == null) {
        var variety = variety(varietiesById, input.varietyId());
        rows.add(
            new Row(
                null,
                variety.id(),
                variety.name(),
                SalesTextNormalizer.normalize(variety.genus()),
                SalesTextNormalizer.normalize(input.spec()),
                input.unit(),
                input.boxes(),
                input.quantity(),
                0,
                SalesTextNormalizer.normalize(input.memo()),
                Set.of()));
        if (state.addLock() != null)
          issues.add(new Issue(IssueCode.ADD_LOCKED, index, null, state.addLock(), null));
        continue;
      }
      var item = itemsById.get(input.itemId());
      if (item == null) throw new IllegalArgumentException("이 전표에 없는 품목입니다. 다시 열어 확인해 주세요.");
      if (!kept.add(item.getId())) throw new IllegalArgumentException("같은 품목을 두 번 보낼 수 없습니다.");
      var row = row(item, input, varietiesById);
      rows.add(row);
      addChanges(changes, row);
      addIssues(issues, row, index, locks.get(item.getId()));
    }
    var added = rows.stream().filter(Row::isNew).toList();
    for (var row : added)
      changes.add(
          new SalesSlipCorrectionChange(
              Kind.ADDED,
              null,
              row.itemName(),
              row.spec(),
              Field.QUANTITY,
              null,
              String.valueOf(row.quantity())));
    var removed = slip.getItems().stream().filter(item -> !kept.contains(item.getId())).toList();
    for (var item : removed) {
      changes.add(
          new SalesSlipCorrectionChange(
              Kind.REMOVED,
              item.getId(),
              item.getItemName(),
              item.getSpec(),
              Field.QUANTITY,
              item.getQuantity().toString(),
              null));
      var lock = locks.get(item.getId());
      if (lock != null && lock.removeLock() != null)
        issues.add(new Issue(IssueCode.REMOVE_LOCKED, null, item.getId(), lock.removeLock(), null));
    }
    return new SalesSlipCorrectionPlan(
        command.saleDate(),
        memo,
        SalesTextNormalizer.normalize(command.internalMemo()),
        List.copyOf(rows),
        removed,
        List.copyOf(changes),
        List.copyOf(issues));
  }

  private static VarietySearchApi.Option variety(
      Map<Long, VarietySearchApi.Option> varieties, Long id) {
    if (id == null) throw new IllegalArgumentException("판매 품목의 품종을 선택하세요.");
    var variety = varieties.get(id);
    if (variety == null) throw new IllegalArgumentException("선택한 품종이 존재하지 않습니다.");
    return variety;
  }

  private static Row row(
      SalesSlipItem item,
      SalesSlipCorrectionCommand.Item input,
      Map<Long, VarietySearchApi.Option> varieties) {
    var changed = EnumSet.noneOf(Field.class);
    Long varietyId = item.getVarietyId();
    // The name written on the slip stays unless another variety is chosen.
    String itemName = item.getItemName();
    String genus = item.getGenus();
    if (input.varietyId() != null && !input.varietyId().equals(varietyId)) {
      var variety = variety(varieties, input.varietyId());
      varietyId = variety.id();
      itemName = variety.name();
      genus = SalesTextNormalizer.normalize(variety.genus());
      changed.add(Field.VARIETY);
    }
    String spec = SalesTextNormalizer.normalize(input.spec());
    if (!Objects.equals(spec, SalesTextNormalizer.normalize(item.getSpec())))
      changed.add(Field.SPEC);
    if (!Objects.equals(input.unit(), item.getUnit())) changed.add(Field.UNIT);
    if (!Objects.equals(input.boxes(), item.getBoxes())) changed.add(Field.BOXES);
    if (!input.quantity().equals(item.getQuantity())) changed.add(Field.QUANTITY);
    int unitPrice = input.unitPrice() == null ? item.getUnitPrice() : input.unitPrice();
    if (unitPrice != item.getUnitPrice()) changed.add(Field.UNIT_PRICE);
    String memo = SalesTextNormalizer.normalize(input.memo());
    if (!Objects.equals(memo, SalesTextNormalizer.normalize(item.getMemo())))
      changed.add(Field.ITEM_MEMO);
    return new Row(
        item,
        varietyId,
        itemName,
        genus,
        spec,
        input.unit(),
        input.boxes(),
        input.quantity(),
        unitPrice,
        memo,
        Set.copyOf(changed));
  }

  private static void addChanges(List<SalesSlipCorrectionChange> changes, Row row) {
    var item = row.item();
    for (var field : Field.values()) {
      if (!row.changed().contains(field)) continue;
      changes.add(
          switch (field) {
            case VARIETY -> change(item, field, item.getItemName(), row.itemName());
            case SPEC -> change(item, field, item.getSpec(), row.spec());
            case UNIT -> change(item, field, item.getUnit(), row.unit());
            case BOXES -> change(item, field, item.getBoxes(), row.boxes());
            case QUANTITY -> change(item, field, item.getQuantity(), row.quantity());
            case UNIT_PRICE -> change(item, field, item.getUnitPrice(), row.unitPrice());
            case ITEM_MEMO -> change(item, field, item.getMemo(), row.memo());
            case SALE_DATE, SLIP_MEMO ->
                throw new IllegalStateException(field + " is not an item value.");
          });
    }
  }

  private static SalesSlipCorrectionChange change(
      SalesSlipItem item, Field field, Object before, Object after) {
    return new SalesSlipCorrectionChange(
        Kind.CHANGED,
        item.getId(),
        item.getItemName(),
        item.getSpec(),
        field,
        before == null ? null : before.toString(),
        after == null ? null : after.toString());
  }

  private static void addIssues(
      List<Issue> issues, Row row, int index, SalesSlipCorrectionState.Item lock) {
    if (lock == null) return;
    Long id = row.item().getId();
    if (row.changed().contains(Field.VARIETY) && lock.varietyLock() != null)
      issues.add(new Issue(IssueCode.VARIETY_LOCKED, index, id, lock.varietyLock(), null));
    if (row.changed().contains(Field.SPEC) && lock.specLock() != null)
      issues.add(new Issue(IssueCode.SPEC_LOCKED, index, id, lock.specLock(), null));
    if (row.changed().contains(Field.QUANTITY)) {
      if (lock.quantityLock() != null)
        issues.add(new Issue(IssueCode.QUANTITY_LOCKED, index, id, lock.quantityLock(), null));
      else if (row.quantity() < lock.linkedQuantity())
        issues.add(
            new Issue(IssueCode.QUANTITY_BELOW_LINKED, index, id, null, lock.linkedQuantity()));
    }
  }
}
