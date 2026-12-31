package com.greenhouse.backend.analytics.application;

import static com.greenhouse.backend.analytics.application.SalesPerformanceQueryService.averageUnitPrice;

import com.greenhouse.backend.analytics.domain.AnalyticsDateRange;
import com.greenhouse.backend.analytics.domain.AuctionAmountBasis;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyAuctionHouse;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyAuctionRound;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyAuctionStats;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyAuctionSummary;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyPartnerOption;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyPartnerPrice;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyPriceSummary;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyPriceWeek;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietySpecOption;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyStatsRange;
import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionDateBasis;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionLot;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRoundOutcome;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.Fact;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** 품종 하나(선택하면 한 규격)의 단가 추세, 거래처별 단가, 경매 회차 통계. */
@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
@RequiredArgsConstructor
public class VarietySalesStatsQueryService {

  /** 선택지와 거래처별 단가 목록의 상한. 넘으면 이름·단가 순 앞부분만 돌려준다. */
  static final int MAX_ITEMS = 100;

  private final SalesPerformanceApi salesPerformance;
  private final VarietySearchApi varieties;
  private final BusinessPartnerQueryApi partners;
  private final AnalyticsProperties properties;
  private final Clock clock;

  /**
   * @param spec 정규화한 규격 이름. {@code null}이거나 비어 있으면 전체 규격, {@code -}이면 규격 미기재다.
   */
  public record Criteria(
      Long varietyId,
      String spec,
      LocalDate from,
      LocalDate to,
      AuctionDateBasis auctionDateBasis,
      AuctionAmountBasis auctionAmount,
      SalesType salesType,
      Long partnerId) {}

  public VarietySalesStatsResponse getVarietySalesStats(Criteria criteria) {
    var variety =
        varieties.findOptionsByIds(Set.of(criteria.varietyId())).stream()
            .findFirst()
            .orElseThrow(() -> new NotFoundException("품종을 찾을 수 없습니다."));
    LocalDate businessDate = TimeConfig.farmToday(clock);
    var range = AnalyticsDateRange.resolveYearToDate(criteria.from(), criteria.to(), businessDate);
    var dateBasis =
        criteria.auctionDateBasis() == null
            ? AuctionDateBasis.SHIPMENT
            : criteria.auctionDateBasis();
    var amountBasis =
        criteria.auctionAmount() == null ? AuctionAmountBasis.GROSS : criteria.auctionAmount();
    BigDecimal rate = properties.auctionCommissionRate();
    BigDecimal auctionShare =
        amountBasis == AuctionAmountBasis.NET_OF_COMMISSION
            ? BigDecimal.ONE.subtract(rate)
            : BigDecimal.ONE;

    // The choices must not shrink to the current choice, so the filters apply after the read.
    var query =
        new SalesPerformanceApi.Query(
            range.from(), range.to(), dateBasis, null, null, criteria.varietyId(), null);
    var allFacts = salesPerformance.collect(query);
    var allLots = salesPerformance.collectAuctionLots(query);
    var partnerNames = partnerNames(allFacts, allLots);

    var spec =
        criteria.spec() == null || criteria.spec().isBlank()
            ? null
            : SalesSpecGrade.of(variety.genus(), criteria.spec());
    var facts =
        allFacts.stream()
            .filter(
                fact -> criteria.salesType() == null || fact.salesType() == criteria.salesType())
            .filter(
                fact ->
                    criteria.partnerId() == null
                        || Objects.equals(fact.partnerId(), criteria.partnerId()))
            .filter(fact -> spec == null || spec.equals(fact.spec()))
            .toList();
    var lots =
        allLots.stream()
            .filter(lot -> criteria.salesType() != SalesType.DIRECT)
            .filter(
                lot ->
                    criteria.partnerId() == null
                        || Objects.equals(lot.partnerId(), criteria.partnerId()))
            .filter(lot -> spec == null || spec.equals(lot.spec()))
            .toList();

    return new VarietySalesStatsResponse(
        new VarietyStatsRange(range.from(), range.to(), businessDate),
        dateBasis,
        amountBasis,
        rate,
        variety.id(),
        variety.name(),
        variety.genus(),
        specOptions(allFacts, allLots),
        partnerOptions(partnerNames),
        price(facts, auctionShare),
        weeks(facts, auctionShare),
        partnerPrices(facts, auctionShare, partnerNames),
        new VarietyAuctionStats(
            summary(lots), rounds(lots, auctionShare), houses(lots, partnerNames)));
  }

  private Map<Long, String> partnerNames(List<Fact> facts, List<AuctionLot> lots) {
    var ids =
        Stream.concat(facts.stream().map(Fact::partnerId), lots.stream().map(AuctionLot::partnerId))
            .filter(Objects::nonNull)
            .distinct()
            .toList();
    if (ids.isEmpty()) return Map.of();
    return partners.getIdentities(ids).entrySet().stream()
        .collect(Collectors.toMap(Map.Entry::getKey, entry -> entry.getValue().name()));
  }

  private static List<VarietySpecOption> specOptions(List<Fact> facts, List<AuctionLot> lots) {
    return Stream.concat(facts.stream().map(Fact::spec), lots.stream().map(AuctionLot::spec))
        .distinct()
        .sorted()
        .limit(MAX_ITEMS)
        .map(spec -> new VarietySpecOption(spec.label()))
        .toList();
  }

  private static List<VarietyPartnerOption> partnerOptions(Map<Long, String> names) {
    return names.entrySet().stream()
        .map(entry -> new VarietyPartnerOption(entry.getKey(), entry.getValue()))
        .sorted(
            Comparator.comparing(VarietyPartnerOption::partnerName)
                .thenComparing(VarietyPartnerOption::partnerId))
        .limit(MAX_ITEMS)
        .toList();
  }

  /** Amount and quantity of some sales; auction amounts already have the commission taken off. */
  private record Sum(long amount, long quantity) {
    static Sum of(Collection<Fact> facts, SalesType type, BigDecimal auctionShare) {
      long amount = 0;
      long quantity = 0;
      for (var fact : facts) {
        if (fact.salesType() != type) continue;
        amount = Math.addExact(amount, fact.amount());
        quantity = Math.addExact(quantity, fact.quantity());
      }
      return new Sum(type == SalesType.AUCTION ? net(amount, auctionShare) : amount, quantity);
    }

    Sum plus(Sum other) {
      return new Sum(Math.addExact(amount, other.amount), Math.addExact(quantity, other.quantity));
    }

    Long average() {
      return averageUnitPrice(amount, quantity);
    }
  }

  private static long net(long amount, BigDecimal auctionShare) {
    return BigDecimal.valueOf(amount)
        .multiply(auctionShare)
        .setScale(0, RoundingMode.HALF_UP)
        .longValueExact();
  }

  private static VarietyPriceSummary price(List<Fact> facts, BigDecimal auctionShare) {
    var direct = Sum.of(facts, SalesType.DIRECT, auctionShare);
    var auction = Sum.of(facts, SalesType.AUCTION, auctionShare);
    var total = direct.plus(auction);
    return new VarietyPriceSummary(
        total.amount(),
        total.quantity(),
        total.average(),
        direct.quantity(),
        direct.average(),
        auction.quantity(),
        auction.average());
  }

  private static List<VarietyPriceWeek> weeks(List<Fact> facts, BigDecimal auctionShare) {
    var byWeek =
        facts.stream()
            .collect(
                Collectors.groupingBy(
                    fact -> fact.date().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)),
                    TreeMap::new,
                    Collectors.toList()));
    if (byWeek.isEmpty()) return List.of();
    var weeks = new ArrayList<VarietyPriceWeek>();
    for (var week = byWeek.firstKey(); !week.isAfter(byWeek.lastKey()); week = week.plusWeeks(1)) {
      var sales = byWeek.getOrDefault(week, List.of());
      var direct = Sum.of(sales, SalesType.DIRECT, auctionShare);
      var auction = Sum.of(sales, SalesType.AUCTION, auctionShare);
      weeks.add(
          new VarietyPriceWeek(
              week,
              Math.addExact(direct.quantity(), auction.quantity()),
              direct.quantity(),
              direct.average(),
              auction.quantity(),
              auction.average()));
    }
    return List.copyOf(weeks);
  }

  private record Seller(Long partnerId, SalesType salesType) {}

  private static List<VarietyPartnerPrice> partnerPrices(
      List<Fact> facts, BigDecimal auctionShare, Map<Long, String> names) {
    return facts.stream()
        .collect(Collectors.groupingBy(fact -> new Seller(fact.partnerId(), fact.salesType())))
        .entrySet()
        .stream()
        .map(entry -> partnerPrice(entry.getKey(), entry.getValue(), auctionShare, names))
        .filter(Objects::nonNull)
        .sorted(
            Comparator.comparingLong(VarietyPartnerPrice::averageUnitPrice)
                .reversed()
                .thenComparing(
                    VarietyPartnerPrice::partnerName,
                    Comparator.nullsLast(Comparator.naturalOrder())))
        .limit(MAX_ITEMS)
        .toList();
  }

  private static VarietyPartnerPrice partnerPrice(
      Seller seller, List<Fact> facts, BigDecimal auctionShare, Map<Long, String> names) {
    var sum = Sum.of(facts, seller.salesType(), auctionShare);
    // Items returned in full have no price of their own.
    var prices =
        facts.stream()
            .map(fact -> Sum.of(List.of(fact), seller.salesType(), auctionShare).average())
            .filter(Objects::nonNull)
            .mapToLong(Long::longValue)
            .summaryStatistics();
    if (sum.average() == null || prices.getCount() == 0) return null;
    return new VarietyPartnerPrice(
        seller.partnerId(),
        seller.partnerId() == null ? null : names.get(seller.partnerId()),
        seller.salesType(),
        sum.quantity(),
        sum.average(),
        prices.getMin(),
        prices.getMax());
  }

  /** Index of the round that sold the last of the lot, or -1 while some of it is unsold. */
  private static int soldOutRound(AuctionLot lot) {
    for (int index = 0; index < lot.rounds().size(); index++)
      if (lot.rounds().get(index).outcome() == AuctionRoundOutcome.SOLD_OUT) return index;
    return -1;
  }

  private static long roundCount(AuctionLot lot, AuctionRoundOutcome outcome) {
    return lot.rounds().stream().filter(round -> round.outcome() == outcome).count();
  }

  private static VarietyAuctionSummary summary(List<AuctionLot> lots) {
    long results = 0;
    long soldOut = 0;
    long firstRound = 0;
    long days = 0;
    long failedLots = 0;
    long failedRounds = 0;
    long partialRounds = 0;
    long unconfirmedRounds = 0;
    for (var lot : lots) {
      long unconfirmed = roundCount(lot, AuctionRoundOutcome.FAILURE_UNCONFIRMED);
      if (lot.rounds().size() > unconfirmed) results++;
      unconfirmedRounds += unconfirmed;
      partialRounds += roundCount(lot, AuctionRoundOutcome.PARTIALLY_SOLD);
      long failed = roundCount(lot, AuctionRoundOutcome.FAILED);
      failedRounds += failed;
      if (failed > 0) failedLots++;
      int round = soldOutRound(lot);
      if (round < 0) continue;
      soldOut++;
      if (round == 0) firstRound++;
      days += ChronoUnit.DAYS.between(lot.shipmentDate(), lot.rounds().get(round).auctionDate());
    }
    return new VarietyAuctionSummary(
        lots.size(),
        results,
        soldOut,
        firstRound,
        soldOut == 0
            ? null
            : BigDecimal.valueOf(days).divide(BigDecimal.valueOf(soldOut), 1, RoundingMode.HALF_UP),
        failedLots,
        failedRounds,
        partialRounds,
        unconfirmedRounds);
  }

  private static List<VarietyAuctionRound> rounds(List<AuctionLot> lots, BigDecimal auctionShare) {
    // Later unsold rounds would only add empty rows.
    int last =
        lots.stream()
            .flatMapToInt(
                lot ->
                    IntStream.range(0, lot.rounds().size())
                        .filter(index -> lot.rounds().get(index).soldQuantity() > 0))
            .max()
            .orElse(-1);
    var rounds = new ArrayList<VarietyAuctionRound>();
    for (int index = 0; index <= last; index++) {
      long soldOut = 0;
      long amount = 0;
      long quantity = 0;
      for (var lot : lots) {
        if (lot.rounds().size() <= index) continue;
        var round = lot.rounds().get(index);
        amount = Math.addExact(amount, round.amount());
        quantity = Math.addExact(quantity, round.soldQuantity());
        if (round.outcome() == AuctionRoundOutcome.SOLD_OUT) soldOut++;
      }
      rounds.add(
          new VarietyAuctionRound(
              index + 1, soldOut, quantity, averageUnitPrice(net(amount, auctionShare), quantity)));
    }
    return List.copyOf(rounds);
  }

  private static List<VarietyAuctionHouse> houses(List<AuctionLot> lots, Map<Long, String> names) {
    return lots.stream().collect(Collectors.groupingBy(AuctionLot::partnerId)).entrySet().stream()
        .map(
            entry ->
                new VarietyAuctionHouse(
                    entry.getKey(), names.get(entry.getKey()), summary(entry.getValue())))
        .sorted(
            Comparator.comparingLong((VarietyAuctionHouse house) -> house.summary().lotCount())
                .reversed()
                .thenComparing(
                    VarietyAuctionHouse::partnerName,
                    Comparator.nullsLast(Comparator.naturalOrder())))
        .limit(MAX_ITEMS)
        .toList();
  }
}
