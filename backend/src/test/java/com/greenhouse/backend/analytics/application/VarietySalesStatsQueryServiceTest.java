package com.greenhouse.backend.analytics.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.greenhouse.backend.analytics.application.VarietySalesStatsQueryService.Criteria;
import com.greenhouse.backend.analytics.domain.AuctionAmountBasis;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyAuctionRound;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyAuctionSummary;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyPartnerOption;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyPartnerPrice;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyPriceSummary;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietyPriceWeek;
import com.greenhouse.backend.analytics.dto.VarietySalesStatsResponse.VarietySpecOption;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionDateBasis;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionLot;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRound;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRoundOutcome;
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
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class VarietySalesStatsQueryServiceTest {

  private static final Clock CLOCK =
      Clock.fixed(Instant.parse("2026-09-05T15:00:00Z"), ZoneOffset.UTC);
  private static final long VARIETY = 10L;
  private static final long BUYER = 1L;
  private static final long HOUSE_A = 2L;
  private static final long HOUSE_B = 3L;
  // A Monday.
  private static final LocalDate WEEK = LocalDate.of(2026, 3, 2);

  private final SalesPerformanceApi sales = mock(SalesPerformanceApi.class);
  private final VarietySearchApi varieties = mock(VarietySearchApi.class);
  private final BusinessPartnerQueryApi partners = mock(BusinessPartnerQueryApi.class);
  private final VarietySalesStatsQueryService service =
      new VarietySalesStatsQueryService(
          sales, varieties, partners, new AnalyticsProperties(new BigDecimal("0.07")), CLOCK);

  @BeforeEach
  void masters() {
    when(varieties.findOptionsByIds(any()))
        .thenReturn(List.of(new VarietySearchApi.Option(VARIETY, "A", "덴드로비움", true)));
    when(partners.getIdentities(any()))
        .thenReturn(
            Map.of(
                BUYER, new Identity(BUYER, "Buyer", PartnerType.WHOLESALE),
                HOUSE_A, new Identity(HOUSE_A, "House A", PartnerType.AUCTION_HOUSE),
                HOUSE_B, new Identity(HOUSE_B, "House B", PartnerType.AUCTION_HOUSE)));
  }

  @Test
  void summarizesPricesByWeekAndPartner() {
    when(sales.collect(any()))
        .thenReturn(
            List.of(
                fact(SalesType.DIRECT, BUYER, WEEK, "2", 1_000, 10),
                fact(SalesType.AUCTION, HOUSE_A, WEEK.plusDays(6), "2", 3_000, 10),
                fact(SalesType.AUCTION, HOUSE_A, WEEK.plusWeeks(2), "2", 500, 5),
                // Everything came back: neither a price nor a seller.
                fact(SalesType.DIRECT, BUYER, WEEK.plusWeeks(2), "2", -100, 0)));

    var result = service.getVarietySalesStats(criteria(null, null, null));

    verify(sales)
        .collect(
            new Query(
                LocalDate.of(2026, 1, 1),
                LocalDate.of(2026, 9, 6),
                AuctionDateBasis.SHIPMENT,
                null,
                null,
                VARIETY,
                null));
    assertThat(result.price())
        .isEqualTo(new VarietyPriceSummary(4_400, 25, 176L, 10, 90L, 15, 233L));
    assertThat(result.weeks())
        .containsExactly(
            new VarietyPriceWeek(WEEK, 20, 10, 100L, 10, 300L),
            new VarietyPriceWeek(WEEK.plusWeeks(1), 0, 0, null, 0, null),
            new VarietyPriceWeek(WEEK.plusWeeks(2), 5, 0, null, 5, 100L));
    assertThat(result.partners())
        .containsExactly(
            new VarietyPartnerPrice(HOUSE_A, "House A", SalesType.AUCTION, 15, 233, 100, 300),
            new VarietyPartnerPrice(BUYER, "Buyer", SalesType.DIRECT, 10, 90, 100, 100));
    assertThat(result.auction().total())
        .isEqualTo(new VarietyAuctionSummary(0, 0, 0, 0, null, 0, 0, 0, 0));
    assertThat(result.auction().rounds()).isEmpty();
  }

  @Test
  void takesCommissionOffAuctionPricesOnly() {
    when(sales.collect(any()))
        .thenReturn(
            List.of(
                fact(SalesType.DIRECT, BUYER, WEEK, "2", 1_000, 10),
                fact(SalesType.AUCTION, HOUSE_A, WEEK, "2", 1_000, 10)));
    when(sales.collectAuctionLots(any()))
        .thenReturn(List.of(lot(HOUSE_A, "2", WEEK, soldOut(WEEK.plusDays(2), 10, 1_000))));

    var result =
        service.getVarietySalesStats(
            new Criteria(
                VARIETY, null, null, null, null, AuctionAmountBasis.NET_OF_COMMISSION, null, null));

    assertThat(result.price())
        .isEqualTo(new VarietyPriceSummary(1_930, 20, 97L, 10, 100L, 10, 93L));
    assertThat(result.partners())
        .extracting(VarietyPartnerPrice::averageUnitPrice)
        .containsExactly(100L, 93L);
    assertThat(result.auction().rounds()).containsExactly(new VarietyAuctionRound(1, 1, 10, 93L));
  }

  @Test
  void countsOnlyConfirmedRoundsWithoutAnySaleAsFailures() {
    when(sales.collectAuctionLots(any()))
        .thenReturn(
            List.of(
                lot(HOUSE_A, "2", WEEK, soldOut(WEEK.plusDays(2), 10, 1_000)),
                lot(
                    HOUSE_A,
                    "2",
                    WEEK,
                    failed(WEEK.plusDays(2)),
                    round(WEEK.plusDays(4), AuctionRoundOutcome.PARTIALLY_SOLD, 4, 320),
                    failed(WEEK.plusDays(7)),
                    soldOut(WEEK.plusDays(9), 6, 300)),
                lot(
                    HOUSE_B,
                    "2",
                    WEEK,
                    round(WEEK.plusDays(1), AuctionRoundOutcome.FAILURE_UNCONFIRMED, 0, 0),
                    soldOut(WEEK.plusDays(4), 10, 700)),
                // Only a guess so far, and no auction yet.
                lot(
                    HOUSE_B,
                    "2",
                    WEEK,
                    round(WEEK.plusDays(1), AuctionRoundOutcome.FAILURE_UNCONFIRMED, 0, 0)),
                lot(HOUSE_B, "2", WEEK)));

    var auction = service.getVarietySalesStats(criteria(null, null, null)).auction();

    // Days to sell out: 2, 9 and 4.
    assertThat(auction.total())
        .isEqualTo(new VarietyAuctionSummary(5, 3, 3, 1, new BigDecimal("5.0"), 1, 2, 1, 2));
    assertThat(auction.rounds())
        .containsExactly(
            new VarietyAuctionRound(1, 1, 10, 100L),
            new VarietyAuctionRound(2, 1, 14, 73L),
            new VarietyAuctionRound(3, 0, 0, null),
            new VarietyAuctionRound(4, 1, 6, 50L));
    assertThat(auction.houses())
        .extracting(
            house -> house.partnerName(),
            house -> house.summary().lotCount(),
            house -> house.summary().failedRoundCount(),
            house -> house.summary().averageDaysToSellOut())
        .containsExactly(
            tuple("House B", 3L, 0L, new BigDecimal("4.0")),
            tuple("House A", 2L, 2L, new BigDecimal("5.5")));
  }

  @Test
  void filtersAfterReadingSoChoicesStayComplete() {
    when(sales.collect(any()))
        .thenReturn(
            List.of(
                fact(SalesType.DIRECT, BUYER, WEEK, "상", 100, 1),
                fact(SalesType.AUCTION, HOUSE_A, WEEK, "2대", 200, 1),
                fact(SalesType.AUCTION, HOUSE_B, WEEK, null, 400, 1)));
    when(sales.collectAuctionLots(any()))
        .thenReturn(
            List.of(
                lot(HOUSE_A, "2대", WEEK, soldOut(WEEK, 1, 200)),
                lot(HOUSE_B, null, WEEK, soldOut(WEEK, 1, 400))));

    var bySpec = service.getVarietySalesStats(criteria("2대", null, null));
    assertThat(bySpec.price().amount()).isEqualTo(200);
    assertThat(bySpec.auction().total().lotCount()).isEqualTo(1);
    assertThat(bySpec.specOptions())
        .containsExactly(
            new VarietySpecOption("2대"), new VarietySpecOption("상"), new VarietySpecOption(null));
    assertThat(bySpec.partnerOptions())
        .containsExactly(
            new VarietyPartnerOption(BUYER, "Buyer"),
            new VarietyPartnerOption(HOUSE_A, "House A"),
            new VarietyPartnerOption(HOUSE_B, "House B"));

    var unspecified = service.getVarietySalesStats(criteria("-", null, null));
    assertThat(unspecified.price().amount()).isEqualTo(400);

    var direct = service.getVarietySalesStats(criteria(null, SalesType.DIRECT, null));
    assertThat(direct.price().amount()).isEqualTo(100);
    assertThat(direct.auction().total().lotCount()).isZero();

    var house = service.getVarietySalesStats(criteria(null, null, HOUSE_B));
    assertThat(house.price().amount()).isEqualTo(400);
    assertThat(house.auction().houses()).hasSize(1);
  }

  @Test
  void rejectsUnknownVarietyAndTooLongRange() {
    assertThatThrownBy(
            () ->
                service.getVarietySalesStats(
                    new Criteria(
                        VARIETY,
                        null,
                        LocalDate.of(2023, 1, 1),
                        LocalDate.of(2026, 1, 1),
                        null,
                        null,
                        null,
                        null)))
        .isInstanceOf(IllegalArgumentException.class);
    when(varieties.findOptionsByIds(any())).thenReturn(List.of());
    assertThatThrownBy(() -> service.getVarietySalesStats(criteria(null, null, null)))
        .isInstanceOf(NotFoundException.class);
  }

  private static Criteria criteria(String spec, SalesType salesType, Long partnerId) {
    return new Criteria(VARIETY, spec, null, null, null, null, salesType, partnerId);
  }

  private static Fact fact(
      SalesType type, Long partnerId, LocalDate date, String spec, long amount, long quantity) {
    return new Fact(
        1L,
        type,
        date,
        partnerId,
        VARIETY,
        "덴드로비움",
        SalesSpecGrade.of("덴드로비움", spec),
        amount,
        quantity);
  }

  private static AuctionLot lot(
      Long house, String spec, LocalDate shipmentDate, AuctionRound... rounds) {
    return new AuctionLot(
        1L, shipmentDate, house, VARIETY, SalesSpecGrade.of("덴드로비움", spec), List.of(rounds));
  }

  private static AuctionRound soldOut(LocalDate date, long quantity, long amount) {
    return round(date, AuctionRoundOutcome.SOLD_OUT, quantity, amount);
  }

  private static AuctionRound failed(LocalDate date) {
    return round(date, AuctionRoundOutcome.FAILED, 0, 0);
  }

  private static AuctionRound round(
      LocalDate date, AuctionRoundOutcome outcome, long quantity, long amount) {
    return new AuctionRound(date, outcome, quantity, amount);
  }
}
