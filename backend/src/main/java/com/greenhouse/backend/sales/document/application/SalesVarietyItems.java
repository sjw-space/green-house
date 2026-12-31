package com.greenhouse.backend.sales.document.application;

import com.greenhouse.backend.farm.spi.variety.VarietySalesItems;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The genus and name written on an item are what was sold then, so only the variety id moves. */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class SalesVarietyItems implements VarietySalesItems {

  private final SalesSlipRepository slips;

  @Override
  public Map<Long, Long> countByVarietyIds(Collection<Long> varietyIds) {
    return slips.countItemsByVarietyIds(varietyIds).stream()
        .collect(
            Collectors.toMap(
                SalesSlipRepository.VarietyItemCount::getVarietyId,
                SalesSlipRepository.VarietyItemCount::getItemCount));
  }

  @Override
  public List<Long> reassign(Long fromVarietyId, Long toVarietyId) {
    slips.lockSlipsOfVariety(fromVarietyId);
    var itemIds = slips.findItemIdsByVarietyId(fromVarietyId);
    if (!itemIds.isEmpty()) slips.reassignVariety(fromVarietyId, toVarietyId);
    return itemIds;
  }
}
