package com.greenhouse.backend.farm.api.orchid.mutation;

import static com.greenhouse.backend.farm.api.orchid.mutation.OrchidGroupMutationCommandNormalizer.normalizeText;

import java.time.LocalDate;
import java.util.List;

/** Points orchid groups, emptied ones included, at another variety and changes nothing else. */
public record ReassignOrchidGroupVarietyMutationCommand(
    OrchidGroupMutationSource source,
    List<Long> orchidGroupIds,
    Long varietyId,
    LocalDate effectiveBusinessDate,
    String reason)
    implements OrchidGroupMutationCommand {

  public ReassignOrchidGroupVarietyMutationCommand {
    if (source == null
        || orchidGroupIds == null
        || orchidGroupIds.isEmpty()
        || varietyId == null
        || effectiveBusinessDate == null) {
      throw new IllegalArgumentException("품종 변경 Mutation의 source, 난 묶음, 품종과 업무일이 필요합니다.");
    }
    orchidGroupIds = orchidGroupIds.stream().distinct().sorted().toList();
    reason = normalizeText(reason);
  }
}
