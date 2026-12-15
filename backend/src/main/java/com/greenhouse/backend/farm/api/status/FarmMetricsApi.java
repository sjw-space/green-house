package com.greenhouse.backend.farm.api.status;

import java.util.List;

public interface FarmMetricsApi {

  InventorySummary getInventorySummary();

  Snapshot getSnapshot();

  /** Farm size, active orchid group status counts, and per-house counts in house order. */
  Overview getOverview();

  public record Snapshot(
      long houseCount,
      long physicalBedCount,
      long bedZoneCount,
      long orchidGroupCount,
      long warningCount) {}

  public record InventorySummary(long saleableQuantity, List<VarietyInventory> varieties) {
    public InventorySummary {
      varieties = List.copyOf(varieties);
    }
  }

  public record VarietyInventory(
      String varietyName, long saleableQuantity, long warningGroupCount) {}

  public record Overview(
      long houseCount,
      long physicalBedCount,
      long bedZoneCount,
      long orchidGroupCount,
      long totalQuantity,
      StatusCounts statusCounts,
      List<HouseCounts> houses) {
    public Overview {
      houses = List.copyOf(houses);
    }
  }

  /** Active orchid group counts by status category; inactive groups are excluded. */
  public record StatusCounts(long normal, long warning, long abnormal) {}

  public record HouseCounts(
      Long houseId,
      Integer houseNumber,
      String houseName,
      Long firstPhysicalBedId,
      long orchidGroupCount,
      long warningGroupCount,
      long abnormalGroupCount) {}
}
