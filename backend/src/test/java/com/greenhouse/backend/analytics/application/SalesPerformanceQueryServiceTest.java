package com.greenhouse.backend.analytics.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.greenhouse.backend.analytics.application.SalesPerformanceQueryService.Criteria;
import com.greenhouse.backend.analytics.domain.AuctionAmountBasis;
import com.greenhouse.backend.analytics.domain.SalesPerformanceGroupBy;
import com.greenhouse.backend.analytics.dto.SalesPerformanceResponse;
import com.greenhouse.backend.analytics.dto.SalesPerformanceResponse.SalesPerformanceRow;
import com.greenhouse.backend.analytics.dto.SalesPerformanceResponse.SalesPerformanceSalesTypeTotal;
import com.greenhouse.backend.farm.api.variety.VarietyKind;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionDateBasis;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.Fact;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.Query;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi.Identity;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

class SalesPerformanceQueryServiceTest {

  // 2026-09-05T15:00Z is already 2026-09-06 on the farm business calendar.
  private static final Clock CLOCK =
      Clock.fixed(Instant.parse("2026-09-05T15:00:00Z"), ZoneOffset.UTC);

  private final SalesPerformanceApi salesPerformance = mock(SalesPerformanceApi.class);
  private final VarietySearchApi varieties = mock(VarietySearchApi.class);
  private final BusinessPartnerQueryApi partners = mock(BusinessPartnerQueryApi.class);
  private final SalesPerformanceQueryService service =
      new SalesPerformanceQueryService(
          salesPerformance,
          varieties,
          partners,
          new AnalyticsProperties(new BigDecimal("0.07")),
          CLOCK);

  @Test
  void defaultsToYearToDateMonthlyGrossShipmentBasisAndFillsEmptyMonths() {
    when(salesPerformance.collect(any()))
        .thenReturn(
            List.of(
                direct(1L, LocalDate.of(2026, 3, 2), 1_000, 2),
                auction(2L, LocalDate.of(2026, 3, 20), 3_000, 3)));

    var result = service.getSalesPerformance(criteria(null, null));

    verify(salesPerformance)
        .collect(
            new Query(
                LocalDate.of(2026, 1, 1),
                LocalDate.of(2026, 9, 6),
                AuctionDateBasis.SHIPMENT,
                null,
                null,
                null,
                null));
    assertThat(result.range())
        .isEqualTo(
            new SalesPerformanceResponse.SalesPerformanceRange(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 9, 6), LocalDate.of(2026, 9, 6)));
    assertThat(result.groupBy()).isEqualTo(SalesPerformanceGroupBy.MONTH);
    assertThat(result.auctionAmount()).isEqualTo(AuctionAmountBasis.GROSS);
    assertThat(result.rows())
        .extracting(SalesPerformanceRow::month)
        .containsExactly(
            "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08",
            "2026-09");
    assertThat(result.rows().get(2))
        .isEqualTo(
            new SalesPerformanceRow(
                "2026-03", null, null, null, null, null, null, null, 4_000, 5, 2, 800L, false));
    assertThat(result.rows().getFirst().averageUnitPrice()).isNull();
    assertThat(result.rows().getLast().partialPeriod()).isTrue();
    assertThat(result.total().amount()).isEqualTo(4_000);
    assertThat(result.total().slipCount()).isEqualTo(2);
    assertThat(result.truncated()).isFalse();
    assertThat(result.varietySubtotals()).isEmpty();
  }

  @Test
  void subtractsCommissionFromAuctionAmountsPerRowOnly() {
    when(salesPerformance.collect(any()))
        .thenReturn(
            List.of(
                direct(1L, LocalDate.of(2026, 3, 2), 1_000, 1),
                auction(2L, LocalDate.of(2026, 3, 3), 1_005, 1),
                auction(3L, LocalDate.of(2026, 4, 3), 1_005, 1)));

    var result =
        service.getSalesPerformance(
            new Criteria(
                LocalDate.of(2026, 3, 1),
                LocalDate.of(2026, 4, 30),
                null,
                null,
                AuctionAmountBasis.NET_OF_COMMISSION,
                null,
                null,
                null,
                null));

    // 1,005 × 0.93 = 934.65 → 935 per row.
    assertThat(result.rows()).extracting(SalesPerformanceRow::amount).containsExactly(1_935L, 935L);
    assertThat(result.total().amount()).isEqualTo(2_870);
    assertThat(result.total().bySalesType())
        .containsExactly(
            new SalesPerformanceSalesTypeTotal(SalesType.DIRECT, 1_000, 1, 1),
            new SalesPerformanceSalesTypeTotal(SalesType.AUCTION, 1_870, 2, 2));
    assertThat(result.auctionCommissionRate()).isEqualByComparingTo("0.07");
  }

  @Test
  void slipOnlyEntriesFollowTheCultivarsWhateverTheirAmount() {
    when(salesPerformance.collect(any()))
        .thenReturn(
            List.of(
                fact(1L, 10L, "가속", "상", 100),
                fact(2L, 11L, "가속", "상", 9_000),
                fact(3L, 12L, "나속", "상", 300),
                fact(4L, null, null, "상", 20_000)));
    when(varieties.findOptionsByIds(any()))
        .thenReturn(
            List.of(
                new VarietySearchApi.Option(10L, "저녁놀", "가속", true),
                new VarietySearchApi.Option(11L, "혼합", "가속", true, VarietyKind.SLIP_MIXED),
                new VarietySearchApi.Option(12L, "무명-1", "나속", true, VarietyKind.UNNAMED)));

    for (var groupBy :
        List.of(SalesPerformanceGroupBy.VARIETY, SalesPerformanceGroupBy.VARIETY_SPEC)) {
      var result = service.getSalesPerformance(criteria(groupBy, null));
      assertThat(result.rows())
          .extracting(SalesPerformanceRow::varietyName)
          .containsExactly("무명-1", "저녁놀", "혼합", null);
      assertThat(result.total().amount()).isEqualTo(29_400);
    }
  }

  @Test
  void ordersVarietySpecRowsByVarietyAmountThenSpecOrder() {
    when(salesPerformance.collect(any()))
        .thenReturn(
            List.of(
                fact(1L, 10L, "카틀레야", "상", 100),
                fact(2L, 10L, "카틀레야", "2", 100),
                fact(2L, 10L, "카틀레야", null, 100),
                fact(4L, 20L, "덴드로비움", "3", 1_000),
                fact(5L, null, null, "1", 5_000)));
    when(varieties.findOptionsByIds(any()))
        .thenReturn(
            List.of(
                new VarietySearchApi.Option(10L, "A", "카틀레야", true),
                new VarietySearchApi.Option(20L, "B", "덴드로비움", false)));

    var result = service.getSalesPerformance(criteria(SalesPerformanceGroupBy.VARIETY_SPEC, null));

    assertThat(result.rows())
        .extracting(row -> row.varietyName() + "/" + row.genus() + "/" + row.spec())
        .containsExactly("B/덴드로비움/3대", "A/카틀레야/2송이", "A/카틀레야/상", "A/카틀레야/null", "null/null/1대");
    assertThat(result.varietySubtotals())
        .extracting(
            row ->
                row.varietyId()
                    + "/"
                    + row.genus()
                    + "/"
                    + row.spec()
                    + "/"
                    + row.amount()
                    + "/"
                    + row.quantity()
                    + "/"
                    + row.slipCount())
        .containsExactly(
            "20/덴드로비움/null/1000/1/1", "10/카틀레야/null/300/3/2", "null/null/null/5000/1/1");
  }

  @Test
  void keepsVarietySubtotalsWithinReturnedRowsButCountsTruncatedSpecs() {
    var facts = new ArrayList<Fact>();
    // The largest variety fills all rows but one of its specs is cut off with the other variety.
    LongStream.rangeClosed(1, SalesPerformanceQueryService.MAX_ROWS + 1)
        .forEach(id -> facts.add(fact(id, 10L, "덴드로비움", String.valueOf(id), 10)));
    facts.add(fact(9_999L, 20L, "덴드로비움", "1", 1));
    when(salesPerformance.collect(any())).thenReturn(facts);
    when(varieties.findOptionsByIds(any()))
        .thenReturn(
            List.of(
                new VarietySearchApi.Option(10L, "A", "덴드로비움", true),
                new VarietySearchApi.Option(20L, "B", "덴드로비움", true)));

    var result = service.getSalesPerformance(criteria(SalesPerformanceGroupBy.VARIETY_SPEC, null));

    assertThat(result.truncated()).isTrue();
    assertThat(result.varietySubtotals())
        .extracting(SalesPerformanceRow::varietyId, SalesPerformanceRow::amount)
        .containsExactly(tuple(10L, (SalesPerformanceQueryService.MAX_ROWS + 1) * 10L));
  }

  @Test
  void resolvesNamesAndSortsVarietyRowsByAmount() {
    when(salesPerformance.collect(any()))
        .thenReturn(
            List.of(
                withVariety(direct(1L, LocalDate.of(2026, 3, 2), 100, 1), 10L),
                withVariety(direct(2L, LocalDate.of(2026, 3, 2), 300, 1), 20L),
                withVariety(direct(3L, LocalDate.of(2026, 3, 2), 500, 1), null)));
    when(varieties.findOptionsByIds(any()))
        .thenReturn(
            List.of(
                new VarietySearchApi.Option(10L, "A", "덴드로비움", true),
                new VarietySearchApi.Option(20L, "B", "덴드로비움", false)));

    var result = service.getSalesPerformance(criteria(SalesPerformanceGroupBy.VARIETY, null));

    assertThat(result.rows())
        .extracting(SalesPerformanceRow::varietyName)
        .containsExactly("B", "A", null);
  }

  @Test
  void resolvesPartnerNames() {
    when(salesPerformance.collect(any()))
        .thenReturn(List.of(direct(1L, LocalDate.of(2026, 3, 2), 100, 1)));
    when(partners.getIdentities(List.of(7L)))
        .thenReturn(Map.of(7L, new Identity(7L, "Buyer", PartnerType.WHOLESALE)));

    var result = service.getSalesPerformance(criteria(SalesPerformanceGroupBy.PARTNER, null));

    assertThat(result.rows()).extracting(SalesPerformanceRow::partnerName).containsExactly("Buyer");
  }

  @Test
  void truncatesRowsButKeepsFullTotals() {
    var facts = new ArrayList<Fact>();
    LongStream.rangeClosed(1, SalesPerformanceQueryService.MAX_ROWS + 1)
        .forEach(id -> facts.add(withVariety(direct(id, LocalDate.of(2026, 3, 2), 1, 1), id)));
    when(salesPerformance.collect(any())).thenReturn(facts);

    var result = service.getSalesPerformance(criteria(SalesPerformanceGroupBy.VARIETY, null));

    assertThat(result.rows()).hasSize(SalesPerformanceQueryService.MAX_ROWS);
    assertThat(result.truncated()).isTrue();
    assertThat(result.total().amount()).isEqualTo(SalesPerformanceQueryService.MAX_ROWS + 1);
  }

  @Test
  void rejectsInvertedOrTooLongRanges() {
    assertThatThrownBy(
            () ->
                service.getSalesPerformance(
                    criteria(null, null, LocalDate.of(2026, 3, 2), LocalDate.of(2026, 3, 1))))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(
            () ->
                service.getSalesPerformance(
                    criteria(null, null, LocalDate.of(2023, 1, 1), LocalDate.of(2026, 1, 1))))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void roundsAverageUnitPriceHalfUp() {
    assertThat(SalesPerformanceQueryService.averageUnitPrice(5, 2)).isEqualTo(3L);
    assertThat(SalesPerformanceQueryService.averageUnitPrice(5, 0)).isNull();
    assertThat(SalesPerformanceQueryService.averageUnitPrice(-5, 2)).isEqualTo(-3L);
  }

  private static Criteria criteria(SalesPerformanceGroupBy groupBy, SalesType salesType) {
    return criteria(groupBy, salesType, null, null);
  }

  private static Criteria criteria(
      SalesPerformanceGroupBy groupBy, SalesType salesType, LocalDate from, LocalDate to) {
    return new Criteria(from, to, groupBy, null, null, salesType, null, null, null);
  }

  private static Fact direct(Long documentId, LocalDate date, long amount, long quantity) {
    return new Fact(
        documentId,
        SalesType.DIRECT,
        date,
        7L,
        null,
        "덴드로비움",
        SalesSpecGrade.UNSPECIFIED,
        amount,
        quantity);
  }

  private static Fact auction(Long documentId, LocalDate date, long amount, long quantity) {
    return new Fact(
        documentId,
        SalesType.AUCTION,
        date,
        8L,
        null,
        "덴드로비움",
        SalesSpecGrade.UNSPECIFIED,
        amount,
        quantity);
  }

  private static Fact fact(
      Long documentId, Long varietyId, String genus, String spec, long amount) {
    return new Fact(
        documentId,
        SalesType.DIRECT,
        LocalDate.of(2026, 3, 2),
        7L,
        varietyId,
        genus,
        SalesSpecGrade.of(genus, spec),
        amount,
        1);
  }

  private static Fact withVariety(Fact fact, Long varietyId) {
    return new Fact(
        fact.documentId(),
        fact.salesType(),
        fact.date(),
        fact.partnerId(),
        varietyId,
        fact.genus(),
        fact.spec(),
        fact.amount(),
        fact.quantity());
  }
}
