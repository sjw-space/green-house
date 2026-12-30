package com.greenhouse.backend.sales.document.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class DirectPriceHistoryReader implements DirectPriceHistoryApi {
  private final SalesSlipRepository slips;
  private final Clock clock;

  @Override
  public List<PriceRange> rangesInYearUntil(Collection<Long> varietyIds, LocalDate asOf) {
    if (varietyIds.isEmpty()) return List.of();
    var until = asOf == null ? TimeConfig.farmToday(clock) : asOf;
    var ranges = new LinkedHashMap<Grade, PriceRange>();
    for (var row :
        slips.findDirectPriceRanges(
            varietyIds, until.minusYears(1), until, SalesSlip.STATUS_DIRECT_OUTBOUND_COMPLETED)) {
      // The same grade is written in several ways, so the rows are joined after normalizing it.
      var spec = SalesSpecGrade.of(row.getGenus(), row.getSpec());
      ranges.merge(
          new Grade(row.getVarietyId(), spec),
          new PriceRange(
              row.getVarietyId(), spec, row.getLowest(), row.getHighest(), row.getItemCount()),
          PriceRange::merge);
    }
    return List.copyOf(ranges.values());
  }

  private record Grade(Long varietyId, SalesSpecGrade spec) {}
}
