package com.greenhouse.backend.farm.status.application;

import com.greenhouse.backend.farm.api.status.FarmMetricsApi;
import com.greenhouse.backend.farm.orchid.domain.OrchidGroupStatusCategory;
import com.greenhouse.backend.farm.orchid.domain.OrchidGroupStatusPolicy;
import com.greenhouse.backend.farm.orchid.repository.OrchidGroupRepository;
import com.greenhouse.backend.farm.structure.domain.House;
import com.greenhouse.backend.farm.structure.repository.BedZoneRepository;
import com.greenhouse.backend.farm.structure.repository.HouseRepository;
import com.greenhouse.backend.farm.structure.repository.PhysicalBedRepository;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class FarmMetricsReader implements FarmMetricsApi {

  private final HouseRepository houseRepository;

  private final PhysicalBedRepository physicalBedRepository;

  private final BedZoneRepository bedZoneRepository;

  private final OrchidGroupRepository orchidGroupRepository;

  @Override
  public InventorySummary getInventorySummary() {
    var varieties =
        orchidGroupRepository
            .summarizeInventory(
                OrchidGroupStatusPolicy.unavailableForSaleStatuses(),
                OrchidGroupStatusPolicy.warningStatuses())
            .stream()
            .map(
                row ->
                    new VarietyInventory(
                        row.getVarietyName(),
                        row.getSaleableQuantity(),
                        row.getWarningGroupCount()))
            .toList();
    return new InventorySummary(
        varieties.stream().mapToLong(VarietyInventory::saleableQuantity).sum(), varieties);
  }

  @Override
  public Snapshot getSnapshot() {
    return new Snapshot(
        houseRepository.count(),
        physicalBedRepository.count(),
        bedZoneRepository.count(),
        orchidGroupRepository.count(),
        orchidGroupRepository.countWarningStatus(OrchidGroupStatusPolicy.warningStatuses()));
  }

  @Override
  public Overview getOverview() {
    var countsByHouseId = new HashMap<Long, Map<OrchidGroupStatusCategory, Long>>();
    var totals = new EnumMap<OrchidGroupStatusCategory, Long>(OrchidGroupStatusCategory.class);
    long quantity = 0;
    for (var row : orchidGroupRepository.summarizeByHouseAndStatus()) {
      var category = OrchidGroupStatusPolicy.category(row.status());
      if (category == OrchidGroupStatusCategory.INACTIVE) {
        continue;
      }
      countsByHouseId
          .computeIfAbsent(row.houseId(), id -> new EnumMap<>(OrchidGroupStatusCategory.class))
          .merge(category, row.groupCount(), Long::sum);
      totals.merge(category, row.groupCount(), Long::sum);
      quantity += row.quantity() == null ? 0 : row.quantity();
    }
    var bedRows = physicalBedRepository.findAllOrderRows();
    var firstBedIdByHouseId = new HashMap<Long, Long>();
    bedRows.forEach(bed -> firstBedIdByHouseId.putIfAbsent(bed.houseId(), bed.id()));
    var houses =
        houseRepository.findAll().stream()
            .sorted(Comparator.comparing(House::getNumber))
            .map(
                house -> {
                  var counts = countsByHouseId.getOrDefault(house.getId(), Map.of());
                  return new HouseCounts(
                      house.getId(),
                      house.getNumber(),
                      house.getName(),
                      firstBedIdByHouseId.get(house.getId()),
                      counts.values().stream().mapToLong(Long::longValue).sum(),
                      counts.getOrDefault(OrchidGroupStatusCategory.WARNING, 0L),
                      counts.getOrDefault(OrchidGroupStatusCategory.ABNORMAL, 0L));
                })
            .toList();
    var statusCounts =
        new StatusCounts(
            totals.getOrDefault(OrchidGroupStatusCategory.NORMAL, 0L),
            totals.getOrDefault(OrchidGroupStatusCategory.WARNING, 0L),
            totals.getOrDefault(OrchidGroupStatusCategory.ABNORMAL, 0L));
    return new Overview(
        houses.size(),
        bedRows.size(),
        bedZoneRepository.count(),
        statusCounts.normal() + statusCounts.warning() + statusCounts.abnormal(),
        quantity,
        statusCounts,
        houses);
  }
}
