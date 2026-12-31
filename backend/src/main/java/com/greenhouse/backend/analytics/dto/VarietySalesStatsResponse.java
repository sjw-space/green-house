package com.greenhouse.backend.analytics.dto;

import com.greenhouse.backend.analytics.domain.AuctionAmountBasis;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionDateBasis;
import com.greenhouse.backend.sales.api.document.SalesType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * 품종 하나의 판매 통계.
 *
 * <p>{@code price}·{@code weeks}·{@code partners}는 판매 실적과 같은 날짜·금액 기준이다. {@code auction}은 {@code
 * auctionDateBasis}와 관계없이 기간에 출하한 경매 품목을 센다. {@code specOptions}·{@code partnerOptions}는 규격·판매
 * 유형·거래처를 고르기 전 해당 품종 전체의 선택지다.
 */
public record VarietySalesStatsResponse(
    VarietyStatsRange range,
    AuctionDateBasis auctionDateBasis,
    AuctionAmountBasis auctionAmount,
    BigDecimal auctionCommissionRate,
    Long varietyId,
    String varietyName,
    String genus,
    List<VarietySpecOption> specOptions,
    List<VarietyPartnerOption> partnerOptions,
    VarietyPriceSummary price,
    List<VarietyPriceWeek> weeks,
    List<VarietyPartnerPrice> partners,
    VarietyAuctionStats auction) {

  public record VarietyStatsRange(LocalDate from, LocalDate to, LocalDate businessDate) {}

  /** {@code spec}이 {@code null}이면 규격 미기재다. 요청에는 {@code -}로 보낸다. */
  public record VarietySpecOption(String spec) {}

  public record VarietyPartnerOption(Long partnerId, String partnerName) {}

  /** 단가는 금액 ÷ 수량이며 수량이 0 이하이면 {@code null}이다. */
  public record VarietyPriceSummary(
      long amount,
      long quantity,
      Long averageUnitPrice,
      long directQuantity,
      Long directAverageUnitPrice,
      long auctionQuantity,
      Long auctionAverageUnitPrice) {}

  /** 월요일에 시작하는 한 주. 첫 판매 주부터 마지막 판매 주까지 판매가 없는 주도 포함한다. */
  public record VarietyPriceWeek(
      LocalDate weekStart,
      long quantity,
      long directQuantity,
      Long directAverageUnitPrice,
      long auctionQuantity,
      Long auctionAverageUnitPrice) {}

  /** 거래처별 단가. 평균 단가가 높은 순이다. 최저·최고는 전표 품목(낙찰일 기준이면 품목의 경매일)마다의 평균 단가 가운데 가장 낮은 값과 가장 높은 값이다. */
  public record VarietyPartnerPrice(
      Long partnerId,
      String partnerName,
      SalesType salesType,
      long quantity,
      long averageUnitPrice,
      long minUnitPrice,
      long maxUnitPrice) {}

  /** 경매 출하 통계. {@code rounds}는 1회차부터 빈 회차 없이 이어진다. */
  public record VarietyAuctionStats(
      VarietyAuctionSummary total,
      List<VarietyAuctionRound> rounds,
      List<VarietyAuctionHouse> houses) {}

  /**
   * 출하 품목 집계.
   *
   * @param lotCount 기간에 출하한 품목
   * @param resultLotCount 그중 확인된 경매 결과가 있는 품목. 비율의 분모다.
   * @param soldOutLotCount 다 팔린 품목
   * @param firstRoundSoldOutLotCount 1번째 경매에서 다 팔린 품목
   * @param averageDaysToSellOut 다 팔린 품목의 출하일부터 마지막 낙찰일까지 평균 일수(소수 첫째 자리)
   * @param failedLotCount 유찰이 한 번이라도 있는 품목
   * @param failedRoundCount 하나도 팔리지 않은 회차(유찰)
   * @param partiallySoldRoundCount 일부만 팔린 회차
   * @param unconfirmedFailureRoundCount 아직 확인하지 않은 유찰 추정 회차. 유찰에는 넣지 않는다.
   */
  public record VarietyAuctionSummary(
      long lotCount,
      long resultLotCount,
      long soldOutLotCount,
      long firstRoundSoldOutLotCount,
      BigDecimal averageDaysToSellOut,
      long failedLotCount,
      long failedRoundCount,
      long partiallySoldRoundCount,
      long unconfirmedFailureRoundCount) {}

  /** {@code round}번째 경매에서 다 팔린 품목 수와 그 회차에 팔린 수량·평균 단가. */
  public record VarietyAuctionRound(
      int round, long soldOutLotCount, long soldQuantity, Long averageUnitPrice) {}

  /** 경매장별 집계. 출하 품목이 많은 순이다. */
  public record VarietyAuctionHouse(
      Long partnerId, String partnerName, VarietyAuctionSummary summary) {}
}
