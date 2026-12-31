package com.greenhouse.backend.farm.spi.variety;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/** Slip items that point at a variety. Sales owns them; Farm calls this while merging varieties. */
public interface VarietySalesItems {

  /** Item counts by variety id. Varieties without items are left out. */
  Map<Long, Long> countByVarietyIds(Collection<Long> varietyIds);

  /**
   * Points the items at another variety and returns their ids. The names written on the slips stay.
   * Locks the slips, so call it before locking orchid groups.
   */
  List<Long> reassign(Long fromVarietyId, Long toVarietyId);
}
