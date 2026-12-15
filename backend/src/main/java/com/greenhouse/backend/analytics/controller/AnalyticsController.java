package com.greenhouse.backend.analytics.controller;

import com.greenhouse.backend.analytics.application.SalesPerformanceQueryService;
import com.greenhouse.backend.analytics.domain.AuctionAmountBasis;
import com.greenhouse.backend.analytics.domain.SalesPerformanceGroupBy;
import com.greenhouse.backend.analytics.dto.SalesPerformanceResponse;
import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionDateBasis;
import com.greenhouse.backend.sales.api.document.SalesType;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

  private final SalesPerformanceQueryService salesPerformanceQueryService;

  /** 완료 전표 판매 실적. 기간을 생략하면 올해 1월 1일부터 업무일까지다. 필터는 각각 한 값만 받는다. */
  @GetMapping("/sales-performance")
  public ApiResponse<SalesPerformanceResponse> getSalesPerformance(
      @RequestParam(required = false) LocalDate from,
      @RequestParam(required = false) LocalDate to,
      @RequestParam(required = false) SalesPerformanceGroupBy groupBy,
      @RequestParam(required = false) AuctionDateBasis auctionDateBasis,
      @RequestParam(required = false) AuctionAmountBasis auctionAmount,
      @RequestParam(required = false) SalesType salesType,
      @RequestParam(required = false) Long partnerId,
      @RequestParam(required = false) Long varietyId,
      @RequestParam(required = false) String genus) {
    return ApiResponse.ok(
        salesPerformanceQueryService.getSalesPerformance(
            new SalesPerformanceQueryService.Criteria(
                from,
                to,
                groupBy,
                auctionDateBasis,
                auctionAmount,
                salesType,
                partnerId,
                varietyId,
                genus)));
  }
}
