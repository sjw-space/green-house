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
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
@RequiredArgsConstructor
public class SalesPerformanceQueryService {

  static final int MAX_ROWS = 200;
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
    var genusSubtotals =
        groupBy == SalesPerformanceGroupBy.GENUS_SPEC
            ? genusSubtotals(rows, range)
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
        genusSubtotals,
        rows.size() > MAX_ROWS);
  }

  private static List<SalesPerformanceRow> genusSubtotals(
      List<RowDraft> rows, AnalyticsDateRange range) {
    var subtotals = new LinkedHashMap<String, RowDraft>();
    for (var row : rows) {
      String genus = row.key().genus();
      var current = subtotals.get(genusKey(row));
      var bucket = new Bucket();
      if (current != null) {
        bucket.quantity = current.bucket().quantity;
        bucket.documentIds.addAll(current.bucket().documentIds);
      }
      bucket.quantity = Math.addExact(bucket.quantity, row.bucket().quantity);
      bucket.documentIds.addAll(row.bucket().documentIds);
      long amount = Math.addExact(current == null ? 0 : current.amount(), row.amount());
      subtotals.put(
          genusKey(row),
          new RowDraft(new Key(null, null, genus, null, null, null), bucket, amount, row.names()));
    }
    return subtotals.values().stream().map(row -> row.toResponse(range)).toList();
  }

  private static Key key(SalesPerformanceGroupBy groupBy, Fact fact) {
    return switch (groupBy) {
      case MONTH -> new Key(YearMonth.from(fact.date()), null, null, null, null, null);
      case VARIETY -> new Key(null, fact.varietyId(), null, null, null, null);
      case GENUS -> new Key(null, null, fact.genus(), null, null, null);
      case GENUS_SPEC -> new Key(null, null, fact.genus(), fact.spec(), null, null);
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

  private record Names(Map<Long, String> varieties, Map<Long, String> partners) {}

  private Names names(SalesPerformanceGroupBy groupBy, Set<Key> keys) {
    var varietyNames = new HashMap<Long, String>();
    var partnerNames = new HashMap<Long, String>();
    if (groupBy == SalesPerformanceGroupBy.VARIETY) {
      var ids = keys.stream().map(Key::varietyId).filter(Objects::nonNull).distinct().toList();
      for (int offset = 0; offset < ids.size(); offset += NAME_CHUNK)
        varieties
            .findOptionsByIds(
                Set.copyOf(ids.subList(offset, Math.min(offset + NAME_CHUNK, ids.size()))))
            .forEach(option -> varietyNames.put(option.id(), option.name()));
    }
    if (groupBy == SalesPerformanceGroupBy.PARTNER) {
      var ids = keys.stream().map(Key::partnerId).filter(Objects::nonNull).distinct().toList();
      if (!ids.isEmpty())
        partners
            .getIdentities(ids)
            .forEach((id, identity) -> partnerNames.put(id, identity.name()));
    }
    return new Names(varietyNames, partnerNames);
  }

  private record RowDraft(Key key, Bucket bucket, long amount, Names names) {
    String name() {
      if (key.varietyId() != null) return names.varieties().get(key.varietyId());
      if (key.partnerId() != null) return names.partners().get(key.partnerId());
      return null;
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
          key.varietyId() == null ? null : names.varieties().get(key.varietyId()),
          key.genus(),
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
      case GENUS_SPEC -> {
        var genusAmounts = new HashMap<String, Long>();
        rows.forEach(row -> genusAmounts.merge(genusKey(row), row.amount(), Long::sum));
        rows.sort(
            Comparator.comparing((RowDraft row) -> row.key().genus() == null)
                .thenComparing(row -> genusAmounts.get(genusKey(row)), Comparator.reverseOrder())
                .thenComparing(
                    row -> row.key().genus(), Comparator.nullsLast(Comparator.naturalOrder()))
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
              Comparator.comparing((RowDraft row) -> row.name() == null)
                  .thenComparing(byAmount)
                  .thenComparing(byName));
    }
  }

  private static String genusKey(RowDraft row) {
    return row.key().genus() == null ? "" : row.key().genus();
  }
}
