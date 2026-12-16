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
 * <p>{@code rows}는 최대 {@code 200}개이며 넘으면 {@code truncated}가 참이다. {@code total}은 잘리기 전 전체 행의 합계다.
 * {@code genusSubtotals}는 {@code GENUS_SPEC}일 때 속별 소계(행 순서의 속 순서, {@code spec}은 {@code null})이며 그
 * 밖에는 비어 있다. 소계 금액은 해당 속 행 금액의 합이고 전표 수는 중복 없이 센다.
 */
public record SalesPerformanceResponse(
    SalesPerformanceRange range,
    SalesPerformanceGroupBy groupBy,
    AuctionDateBasis auctionDateBasis,
    AuctionAmountBasis auctionAmount,
    BigDecimal auctionCommissionRate,
    SalesPerformanceTotal total,
    List<SalesPerformanceRow> rows,
    List<SalesPerformanceRow> genusSubtotals,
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
   * null}이면 규격 미기재다. {@code averageUnitPrice}는 수량이 0 이하이면 {@code null}이다. {@code partialPeriod}는 월
   * 행이 조회 기간에 일부만 포함될 때 참이다.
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
