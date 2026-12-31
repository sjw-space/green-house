package com.greenhouse.backend.farm.variety.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.api.orchid.mutation.OrchidGroupMutationSources;
import com.greenhouse.backend.farm.api.orchid.mutation.ReassignOrchidGroupVarietyMutationCommand;
import com.greenhouse.backend.farm.inbound.repository.InboundRecordRepository;
import com.greenhouse.backend.farm.mutation.engine.OrchidGroupMutationEngine;
import com.greenhouse.backend.farm.orchid.repository.OrchidGroupRepository;
import com.greenhouse.backend.farm.orchid.repository.OrchidGroupSummaryRepository;
import com.greenhouse.backend.farm.orchid.repository.VarietyInventorySummary;
import com.greenhouse.backend.farm.spi.variety.VarietyNameRules;
import com.greenhouse.backend.farm.spi.variety.VarietySalesItems;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.farm.variety.domain.VarietyMerge;
import com.greenhouse.backend.farm.variety.repository.VarietyMergeRepository;
import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import com.greenhouse.backend.farm.variety.web.dto.VarietyMergePreviewResponse;
import com.greenhouse.backend.farm.variety.web.dto.VarietyMergeRequest;
import com.greenhouse.backend.farm.variety.web.dto.VarietyMergeResponse;
import com.greenhouse.backend.farm.variety.web.dto.VarietyResponse;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Turns two registered varieties into one. References by id move to the kept variety; names already
 * written on slips, shipments and work records stay. There is no undo.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class VarietyMergeService {

  private final VarietyRepository varieties;
  private final VarietyMergeRepository merges;
  private final OrchidGroupRepository orchidGroups;
  private final OrchidGroupSummaryRepository summaries;
  private final InboundRecordRepository inboundRecords;
  private final VarietySalesItems salesItems;
  private final VarietyNameRules nameRules;
  private final OrchidGroupMutationEngine mutationEngine;
  private final VarietyAuditSupport audit;
  private final VarietyResponseAssembler responses;
  private final Clock clock;

  @Transactional(readOnly = true)
  public VarietyMergePreviewResponse preview(Long varietyId, Long otherVarietyId) {
    requireTwo(varietyId, otherVarietyId);
    var ids = List.of(varietyId, otherVarietyId);
    var pair = pair(varieties.findAllById(ids), varietyId, otherVarietyId);
    var inventory =
        summaries.summarizeVarieties(ids).stream()
            .collect(Collectors.toMap(VarietyInventorySummary::varietyId, Function.identity()));
    var sales = salesItems.countByVarietyIds(ids);
    var inbound =
        inboundRecords.countByVarietyIds(ids).stream()
            .collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
    return new VarietyMergePreviewResponse(
        List.of(
            side(pair.kept(), pair.merged(), inventory, sales, inbound),
            side(pair.merged(), pair.kept(), inventory, sales, inbound)),
        pair.genusDiffers());
  }

  @Transactional(readOnly = true)
  public List<VarietyMergeResponse> history(Long varietyId) {
    if (!varieties.existsById(varietyId)) throw new NotFoundException("품종을 찾을 수 없습니다.");
    return merges.findTop100ByVarietyIdOrderByIdDesc(varietyId).stream()
        .map(VarietyMergeResponse::from)
        .toList();
  }

  /** Locks varieties, then slips, inbound records and orchid groups, each in id order. */
  public VarietyResponse merge(Long keptId, VarietyMergeRequest request, String actor) {
    Long mergedId = request.mergedVarietyId();
    requireTwo(keptId, mergedId);
    var pair = pair(varieties.findAllForUpdateByIdIn(List.of(keptId, mergedId)), keptId, mergedId);
    Variety kept = pair.kept();
    Variety merged = pair.merged();
    if (!kept.canAbsorb(merged)) {
      throw new IllegalArgumentException("비활성 품종으로 활성 품종을 합칠 수 없습니다. 남길 품종을 바꿔 주세요.");
    }
    if (pair.genusDiffers() && !Boolean.TRUE.equals(request.genusMismatchConfirmed())) {
      throw new ConflictException(
          "VARIETY_MERGE_GENUS_UNCONFIRMED", "속이 서로 다릅니다. 같은 품종이 맞는지 확인해 주세요.");
    }

    String reason =
        request.reason() == null || request.reason().isBlank() ? null : request.reason().strip();
    var record = new VarietyMerge(kept, merged, reason, actor, TimeConfig.utcNow(clock));
    Map<String, Object> keptBefore = audit.snapshot(kept);
    Map<String, Object> mergedBefore = audit.snapshot(merged);

    List<Long> itemIds = salesItems.reassign(mergedId, keptId);
    List<Long> inboundIds = inboundRecords.findIdsByVarietyId(mergedId);
    if (!inboundIds.isEmpty()) {
      inboundRecords
          .findRootsForUpdateByIdIn(inboundIds)
          .forEach(inbound -> inbound.reassignVariety(kept));
    }
    int groupsWithPlants = groupsWithPlants(mergedId);
    List<Long> groupIds = orchidGroups.findIdsByVarietyId(mergedId);
    if (!groupIds.isEmpty()) moveGroups(groupIds, kept, merged);
    nameRules.merge(
        new VarietyNameRules.MergedName(
            merged.getGenus(),
            merged.getName(),
            kept.getName(),
            varieties.existsByNameAndIdNot(merged.getName(), mergedId)));
    kept.absorbNames(merged);

    record.moved(groupIds, groupsWithPlants, itemIds, inboundIds);
    merges.save(record);
    merges.follow(mergedId, keptId);
    var context = Map.<String, Object>of("keptVarietyId", keptId, "mergedVarietyId", mergedId);
    audit.recordMerged(kept, keptBefore, merged, mergedBefore, context);
    remove(merged);
    return responses.assemble(kept);
  }

  private void moveGroups(List<Long> groupIds, Variety kept, Variety merged) {
    mutationEngine.reassignVariety(
        new ReassignOrchidGroupVarietyMutationCommand(
            OrchidGroupMutationSources.farmBatch(
                "VARIETY", kept.getId().toString(), "MERGE:" + merged.getId(), UUID.randomUUID()),
            groupIds,
            kept.getId(),
            TimeConfig.farmToday(clock),
            "품종 합치기"));
  }

  private int groupsWithPlants(Long varietyId) {
    return summaries.summarizeVarieties(List.of(varietyId)).stream()
        .mapToInt(row -> Math.toIntExact(row.groupCount()))
        .sum();
  }

  /** The foreign keys refuse this when a record of the variety was added in the meantime. */
  private void remove(Variety merged) {
    try {
      varieties.flush();
      varieties.delete(merged);
      varieties.flush();
    } catch (DataIntegrityViolationException exception) {
      throw new ConflictException(
          "VARIETY_MERGE_CHANGED", "합치는 동안 " + merged.getName() + "에 새 기록이 생겼습니다. 다시 확인하고 합쳐 주세요.");
    }
  }

  private static VarietyMergePreviewResponse.VarietyMergeSide side(
      Variety variety,
      Variety other,
      Map<Long, VarietyInventorySummary> inventory,
      Map<Long, Long> sales,
      Map<Long, Long> inbound) {
    Long id = variety.getId();
    var groups = inventory.getOrDefault(id, new VarietyInventorySummary(id, 0, 0, 0));
    return new VarietyMergePreviewResponse.VarietyMergeSide(
        id,
        variety.getCode(),
        variety.getGenus(),
        variety.getName(),
        variety.getDefaultPotSize(),
        variety.isActive(),
        groups.groupCount(),
        groups.quantity(),
        sales.getOrDefault(id, 0L),
        inbound.getOrDefault(id, 0L),
        variety.canAbsorb(other));
  }

  private static void requireTwo(Long keptId, Long mergedId) {
    if (keptId.equals(mergedId)) {
      throw new IllegalArgumentException("서로 다른 두 품종을 골라 주세요.");
    }
  }

  private static Pair pair(List<Variety> found, Long keptId, Long mergedId) {
    if (found.size() != 2) throw new NotFoundException("품종을 찾을 수 없습니다.");
    var byId = found.stream().collect(Collectors.toMap(Variety::getId, Function.identity()));
    found.forEach(Variety::requireCultivar);
    return new Pair(byId.get(keptId), byId.get(mergedId));
  }

  private record Pair(Variety kept, Variety merged) {
    boolean genusDiffers() {
      return !kept.getGenus().equals(merged.getGenus());
    }
  }
}
