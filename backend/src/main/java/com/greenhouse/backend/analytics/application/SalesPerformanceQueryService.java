package com.greenhouse.backend.analytics.application;

import com.greenhouse.backend.analytics.domain.AnalyticsDateRange;
import com.greenhouse.backend.analytics.domain.AuctionAmountBasis;
import com.greenhouse.backend.analytics.domain.SalesPerformanceGroupBy;
import com.greenhouse.backend.analytics.dto.SalesPerformanceResponse;
import com.greenhouse.backend.analytics.dto.SalesPerformanceResponse.SalesPerformanceRow;
import com.greenhouse.backend.analytics.dto.SalesPerformanceResponse.SalesPerformanceSalesTypeTotal;
import com.greenhouse.backend.analytics.dto.SalesPerformanceResponse.SalesPerformanceTotal;
import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionDateBasis;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.Fact;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
@RequiredArgsConstructor
public class SalesPerformanceQueryService {

  static final int MAX_ROWS = 500;
  private static final int NAME_CHUNK = 500;

  private final SalesPerformanceApi salesPerformance;
  private final VarietySearchApi varieties;
  private final BusinessPartnerQueryApi partners;
  private final AnalyticsProperties properties;
  private final Clock clock;

  public record Criteria(
      LocalDate from,
      LocalDate to,
      SalesPerformanceGroupBy groupBy,
      AuctionDateBasis auctionDateBasis,
      AuctionAmountBasis auctionAmount,
      SalesType salesType,
      Long partnerId,
      Long varietyId,
      String genus) {}

  /** 행을 나누는 키. 기준에 해당하지 않는 값은 {@code null}이다. */
  private record Key(
      YearMonth month,
      Long varietyId,
      String genus,
      SalesSpecGrade spec,
      Long partnerId,
      SalesType salesType) {}

  private static final class Bucket {
    long directAmount;
    long auctionAmount;
    long quantity;
    final Set<Long> documentIds = new HashSet<>();
  }

  public SalesPerformanceResponse getSalesPerformance(Criteria criteria) {
    LocalDate businessDate = TimeConfig.farmToday(clock);
    var range = AnalyticsDateRange.resolveYearToDate(criteria.from(), criteria.to(), businessDate);
    var groupBy = criteria.groupBy() == null ? SalesPerformanceGroupBy.MONTH : criteria.groupBy();
    var dateBasis =
        criteria.auctionDateBasis() == null
            ? AuctionDateBasis.SHIPMENT
            : criteria.auctionDateBasis();
    var amountBasis =
        criteria.auctionAmount() == null ? AuctionAmountBasis.GROSS : criteria.auctionAmount();
    String genus =
        criteria.genus() == null || criteria.genus().isBlank() ? null : criteria.genus().strip();
    var facts =
        salesPerformance.collect(
            new SalesPerformanceApi.Query(
                range.from(),
                range.to(),
                dateBasis,
                criteria.salesType(),
                criteria.partnerId(),
                criteria.varietyId(),
                genus));

    BigDecimal rate = properties.auctionCommissionRate();
    BigDecimal auctionShare =
        amountBasis == AuctionAmountBasis.NET_OF_COMMISSION ? BigDecimal.ONE.subtract(rate) : null;

    var buckets = new LinkedHashMap<Key, Bucket>();
    if (groupBy == SalesPerformanceGroupBy.MONTH)
      for (var month = YearMonth.from(range.from());
          !month.isAfter(YearMonth.from(range.to()));
          month = month.plusMonths(1))
        buckets.put(new Key(month, null, null, null, null, null), new Bucket());
    var byType = new LinkedHashMap<SalesType, Bucket>();
    for (var fact : facts) {
      add(buckets.computeIfAbsent(key(groupBy, fact), ignored -> new Bucket()), fact);
      add(byType.computeIfAbsent(fact.salesType(), ignored -> new Bucket()), fact);
    }

    var names = names(groupBy, buckets.keySet());
    var rows = new ArrayList<RowDraft>();
    buckets.forEach(
        (key, bucket) -> rows.add(new RowDraft(key, bucket, amount(bucket, auctionShare), names)));
    sort(groupBy, rows);

    long totalAmount = rows.stream().mapToLong(RowDraft::amount).sum();
    long totalQuantity = facts.stream().mapToLong(Fact::quantity).sum();
    long slipCount = facts.stream().map(Fact::documentId).distinct().count();
    var typeTotals =
        byType.entrySet().stream()
            .sorted(Map.Entry.comparingByKey())
            .map(
                entry ->
                    new SalesPerformanceSalesTypeTotal(
                        entry.getKey(),
                        entry.getKey() == SalesType.AUCTION
                            ? rows.stream()
                                .mapToLong(row -> auctionAmount(row.bucket(), auctionShare))
                                .sum()
                            : entry.getValue().directAmount,
                        entry.getValue().quantity,
                        entry.getValue().documentIds.size()))
            .toList();

    var responseRows = rows.stream().limit(MAX_ROWS).map(row -> row.toResponse(range)).toList();
    var varietySubtotals =
        groupBy == SalesPerformanceGroupBy.VARIETY_SPEC
            ? varietySubtotals(rows, range)
            : List.<SalesPerformanceRow>of();
    return new SalesPerformanceResponse(
        new SalesPerformanceResponse.SalesPerformanceRange(range.from(), range.to(), businessDate),
        groupBy,
        dateBasis,
        amountBasis,
        rate,
        new SalesPerformanceTotal(
            totalAmount,
            totalQuantity,
            slipCount,
            averageUnitPrice(totalAmount, totalQuantity),
            typeTotals),
        responseRows,
        varietySubtotals,
        rows.size() > MAX_ROWS);
  }

  /** Subtotals of the varieties whose rows are returned, in row order, over all of their rows. */
  private static List<SalesPerformanceRow> varietySubtotals(
      List<RowDraft> rows, AnalyticsDateRange range) {
    var subtotals = new LinkedHashMap<Optional<Long>, RowDraft>();
    for (var row : rows.subList(0, Math.min(MAX_ROWS, rows.size())))
      subtotals.computeIfAbsent(
          varietyKey(row),
          ignored ->
              new RowDraft(
                  new Key(null, row.key().varietyId(), null, null, null, null),
                  new Bucket(),
                  0,
                  row.names()));
    for (var row : rows)
      subtotals.computeIfPresent(varietyKey(row), (ignored, subtotal) -> subtotal.plus(row));
    return subtotals.values().stream().map(row -> row.toResponse(range)).toList();
  }

  private static Key key(SalesPerformanceGroupBy groupBy, Fact fact) {
    return switch (groupBy) {
      case MONTH -> new Key(YearMonth.from(fact.date()), null, null, null, null, null);
      case VARIETY -> new Key(null, fact.varietyId(), null, null, null, null);
      case VARIETY_SPEC -> new Key(null, fact.varietyId(), null, fact.spec(), null, null);
      case GENUS -> new Key(null, null, fact.genus(), null, null, null);
      case PARTNER -> new Key(null, null, null, null, fact.partnerId(), null);
      case SALES_TYPE -> new Key(null, null, null, null, null, fact.salesType());
    };
  }

  private static void add(Bucket bucket, Fact fact) {
    if (fact.salesType() == SalesType.AUCTION)
      bucket.auctionAmount = Math.addExact(bucket.auctionAmount, fact.amount());
    else bucket.directAmount = Math.addExact(bucket.directAmount, fact.amount());
    bucket.quantity = Math.addExact(bucket.quantity, fact.quantity());
    bucket.documentIds.add(fact.documentId());
  }

  private static long auctionAmount(Bucket bucket, BigDecimal auctionShare) {
    if (auctionShare == null) return bucket.auctionAmount;
    return BigDecimal.valueOf(bucket.auctionAmount)
        .multiply(auctionShare)
        .setScale(0, RoundingMode.HALF_UP)
        .longValueExact();
  }

  private static long amount(Bucket bucket, BigDecimal auctionShare) {
    return Math.addExact(bucket.directAmount, auctionAmount(bucket, auctionShare));
  }

  static Long averageUnitPrice(long amount, long quantity) {
    if (quantity <= 0) return null;
    return BigDecimal.valueOf(amount)
        .divide(BigDecimal.valueOf(quantity), 0, RoundingMode.HALF_UP)
        .longValueExact();
  }

  private record Names(Map<Long, VarietySearchApi.Option> varieties, Map<Long, String> partners) {
    String variety(Long id) {
      var option = varieties.get(id);
      return option == null ? null : option.name();
    }

    boolean slipOnly(Long varietyId) {
      var option = varieties.get(varietyId);
      return option != null && option.kind().slipOnly();
    }

    String genus(Long varietyId) {
      var option = varieties.get(varietyId);
      return option == null ? null : option.genus();
    }
  }

  private Names names(SalesPerformanceGroupBy groupBy, Set<Key> keys) {
    var varietyOptions = new HashMap<Long, VarietySearchApi.Option>();
    var partnerNames = new HashMap<Long, String>();
    if (groupBy == SalesPerformanceGroupBy.VARIETY
        || groupBy == SalesPerformanceGroupBy.VARIETY_SPEC) {
      var ids = keys.stream().map(Key::varietyId).filter(Objects::nonNull).distinct().toList();
      for (int offset = 0; offset < ids.size(); offset += NAME_CHUNK)
        varieties
            .findOptionsByIds(
                Set.copyOf(ids.subList(offset, Math.min(offset + NAME_CHUNK, ids.size()))))
            .forEach(option -> varietyOptions.put(option.id(), option));
    }
    if (groupBy == SalesPerformanceGroupBy.PARTNER) {
      var ids = keys.stream().map(Key::partnerId).filter(Objects::nonNull).distinct().toList();
      if (!ids.isEmpty())
        partners
            .getIdentities(ids)
            .forEach((id, identity) -> partnerNames.put(id, identity.name()));
    }
    return new Names(varietyOptions, partnerNames);
  }

  private record RowDraft(Key key, Bucket bucket, long amount, Names names) {
    String name() {
      if (key.varietyId() != null) return names.variety(key.varietyId());
      if (key.partnerId() != null) return names.partners().get(key.partnerId());
      return null;
    }

    /** Rows that stand for no single cultivar or partner come after the ones that can be ranked. */
    int rankGroup() {
      if (name() == null) return 2;
      return key.varietyId() != null && names.slipOnly(key.varietyId()) ? 1 : 0;
    }

    RowDraft plus(RowDraft other) {
      var sum = new Bucket();
      sum.quantity = Math.addExact(bucket.quantity, other.bucket.quantity);
      sum.documentIds.addAll(bucket.documentIds);
      sum.documentIds.addAll(other.bucket.documentIds);
      return new RowDraft(key, sum, Math.addExact(amount, other.amount), names);
    }

    SalesPerformanceRow toResponse(AnalyticsDateRange range) {
      var month = key.month();
      boolean partial =
          month != null
              && (range.from().isAfter(month.atDay(1))
                  || range.to().isBefore(month.atEndOfMonth()));
      return new SalesPerformanceRow(
          month == null ? null : month.toString(),
          key.varietyId(),
          key.varietyId() == null ? null : names.variety(key.varietyId()),
          key.varietyId() == null ? key.genus() : names.genus(key.varietyId()),
          key.spec() == null ? null : key.spec().label(),
          key.partnerId(),
          key.partnerId() == null ? null : names.partners().get(key.partnerId()),
          key.salesType(),
          amount,
          bucket.quantity,
          bucket.documentIds.size(),
          averageUnitPrice(amount, bucket.quantity),
          partial);
    }
  }

  private static void sort(SalesPerformanceGroupBy groupBy, List<RowDraft> rows) {
    Comparator<RowDraft> byAmount = Comparator.comparingLong(RowDraft::amount).reversed();
    Comparator<RowDraft> byName =
        Comparator.comparing(RowDraft::name, Comparator.nullsLast(Comparator.naturalOrder()));
    switch (groupBy) {
      case MONTH -> rows.sort(Comparator.comparing(row -> row.key().month()));
      case VARIETY_SPEC -> {
        var varietyAmounts = new HashMap<Optional<Long>, Long>();
        rows.forEach(row -> varietyAmounts.merge(varietyKey(row), row.amount(), Math::addExact));
        rows.sort(
            Comparator.comparingInt(RowDraft::rankGroup)
                .thenComparing(
                    row -> varietyAmounts.get(varietyKey(row)), Comparator.reverseOrder())
                .thenComparing(byName)
                .thenComparing(
                    row -> row.key().varietyId(), Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(row -> row.key().spec()));
      }
      case GENUS ->
          rows.sort(
              Comparator.comparing((RowDraft row) -> row.key().genus() == null)
                  .thenComparing(byAmount)
                  .thenComparing(
                      row -> row.key().genus(), Comparator.nullsLast(Comparator.naturalOrder())));
      case SALES_TYPE -> rows.sort(byAmount.thenComparing(row -> row.key().salesType()));
      case VARIETY, PARTNER ->
          rows.sort(
              Comparator.comparingInt(RowDraft::rankGroup)
                  .thenComparing(byAmount)
                  .thenComparing(byName));
    }
  }

  /** 품종을 연결하지 않은 행도 한 묶음으로 센다. */
  private static Optional<Long> varietyKey(RowDraft row) {
    return Optional.ofNullable(row.key().varietyId());
  }
}
