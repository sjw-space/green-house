package com.greenhouse.backend.analytics.dto;

import com.greenhouse.backend.analytics.domain.AuctionAmountBasis;
import com.greenhouse.backend.analytics.domain.SalesPerformanceGroupBy;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionDateBasis;
import com.greenhouse.backend.sales.api.document.SalesType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * 판매 실적 조회 결과.
 *
 * <p>{@code rows}는 최대 {@code 500}개이며 넘으면 {@code truncated}가 참이다. {@code total}은 잘리기 전 전체 행의 합계다.
 * 품종을 하나로 적지 못한 행(무명·혼합·속 이름)은 품종 행 뒤에, 품종을 연결하지 않은 행은 맨 뒤에 온다. {@code varietySubtotals}는 {@code
 * VARIETY_SPEC}일 때 {@code rows}에 나온 품종의 소계(행 순서의 품종 순서, {@code spec}은 {@code null})이며 그 밖에는 비어 있다.
 * 소계는 잘린 행까지 포함한 해당 품종 행 금액의 합이고 전표 수는 중복 없이 센다.
 */
public record SalesPerformanceResponse(
    SalesPerformanceRange range,
    SalesPerformanceGroupBy groupBy,
    AuctionDateBasis auctionDateBasis,
    AuctionAmountBasis auctionAmount,
    BigDecimal auctionCommissionRate,
    SalesPerformanceTotal total,
    List<SalesPerformanceRow> rows,
    List<SalesPerformanceRow> varietySubtotals,
    boolean truncated) {

  public record SalesPerformanceRange(LocalDate from, LocalDate to, LocalDate businessDate) {}

  public record SalesPerformanceTotal(
      long amount,
      long quantity,
      long slipCount,
      Long averageUnitPrice,
      List<SalesPerformanceSalesTypeTotal> bySalesType) {}

  public record SalesPerformanceSalesTypeTotal(
      SalesType salesType, long amount, long quantity, long slipCount) {}

  /**
   * 한 집계 행. 기준에 해당하지 않는 식별 필드는 {@code null}이다. {@code month}는 {@code yyyy-MM}, {@code spec}이 {@code
   * null}이면 규격 미기재다. {@code VARIETY}·{@code VARIETY_SPEC} 행의 {@code genus}는 품종의 현재 속이며 표시용이다.
   * {@code averageUnitPrice}는 수량이 0 이하이면 {@code null}이다. {@code partialPeriod}는 월 행이 조회 기간에 일부만 포함될
   * 때 참이다.
   */
  public record SalesPerformanceRow(
      String month,
      Long varietyId,
      String varietyName,
      String genus,
      String spec,
      Long partnerId,
      String partnerName,
      SalesType salesType,
      long amount,
      long quantity,
      long slipCount,
      Long averageUnitPrice,
      boolean partialPeriod) {}
}
