package com.greenhouse.backend.dashboard.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.greenhouse.backend.dashboard.domain.DashboardAttentionSeverity;
import com.greenhouse.backend.dashboard.domain.DashboardAttentionType;
import com.greenhouse.backend.dashboard.dto.DashboardAttentionResponse;
import com.greenhouse.backend.farm.api.status.FarmMetricsApi;
import com.greenhouse.backend.sales.api.auction.AuctionMetricsApi;
import com.greenhouse.backend.sales.api.document.SalesMetricsApi;
import com.greenhouse.backend.work.api.operation.WorkOperationMetricsApi;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class DashboardQueryServiceTest {

  private final FarmMetricsApi farm = mock(FarmMetricsApi.class);
  private final SalesMetricsApi sales = mock(SalesMetricsApi.class);
  private final AuctionMetricsApi auction = mock(AuctionMetricsApi.class);
  private final WorkOperationMetricsApi work = mock(WorkOperationMetricsApi.class);

  @Test
  void usesTheKoreanBusinessMonthAndOrdersAttentionBySeverity() {
    // 2026-11-30T15:00Z is already 2026-12-01 in Korea.
    Clock clock = Clock.fixed(Instant.parse("2026-11-30T15:00:00Z"), ZoneOffset.UTC);
    var businessDate = LocalDate.of(2026, 12, 1);
    when(farm.getOverview())
        .thenReturn(
            new FarmMetricsApi.Overview(
                2,
                4,
                8,
                10,
                500,
                new FarmMetricsApi.StatusCounts(7, 2, 1),
                List.of(new FarmMetricsApi.HouseCounts(1L, 1, "1동", 11L, 10, 2, 1))));
    when(sales.outstanding()).thenReturn(new SalesMetricsApi.Outstanding(3, 9000));
    when(sales.countDraftSlips()).thenReturn(4L);
    when(sales.countCompletedSlips(businessDate, businessDate)).thenReturn(6L);
    when(sales.sumSales(businessDate, businessDate)).thenReturn(12000L);
    when(auction.getBacklog()).thenReturn(new AuctionMetricsApi.Backlog(140, 2, 0));
    when(work.getBoard(DashboardQueryService.RECENT_WORK_LIMIT))
        .thenReturn(new WorkOperationMetricsApi.Board(2, 3, LocalDate.of(2026, 11, 29), List.of()));

    var overview = new DashboardQueryService(farm, sales, auction, work, clock).getOverview();

    assertThat(overview.businessDate()).isEqualTo(businessDate);
    assertThat(overview.periodFrom()).isEqualTo(businessDate);
    assertThat(overview.periodTo()).isEqualTo(businessDate);
    assertThat(overview.attention())
        .containsExactly(
            new DashboardAttentionResponse(
                DashboardAttentionType.ABNORMAL_ORCHID_GROUPS,
                DashboardAttentionSeverity.CRITICAL,
                1),
            new DashboardAttentionResponse(
                DashboardAttentionType.AUCTION_REVIEW_REQUIRED,
                DashboardAttentionSeverity.CRITICAL,
                2),
            new DashboardAttentionResponse(
                DashboardAttentionType.WARNING_ORCHID_GROUPS,
                DashboardAttentionSeverity.WARNING,
                2),
            new DashboardAttentionResponse(
                DashboardAttentionType.AUCTION_RETURN_PENDING,
                DashboardAttentionSeverity.WARNING,
                0),
            new DashboardAttentionResponse(
                DashboardAttentionType.DRAFT_SALES_SLIPS, DashboardAttentionSeverity.INFO, 4),
            new DashboardAttentionResponse(
                DashboardAttentionType.OPEN_WORK_OPERATIONS, DashboardAttentionSeverity.INFO, 5));
    assertThat(overview.sales().completedSlipCount()).isEqualTo(6);
    assertThat(overview.sales().salesAmount()).isEqualTo(12000);
    assertThat(overview.sales().unpaidSlipCount()).isEqualTo(3);
    assertThat(overview.sales().unpaidAmount()).isEqualTo(9000);
    assertThat(overview.houses())
        .singleElement()
        .satisfies(
            house -> {
              assertThat(house.firstPhysicalBedId()).isEqualTo(11L);
              assertThat(house.warningGroupCount()).isEqualTo(2);
              assertThat(house.abnormalGroupCount()).isEqualTo(1);
            });
    verify(sales).countCompletedSlips(businessDate, businessDate);
  }

  @Test
  void declaresAttentionTypesInSeverityOrder() {
    var severities =
        Arrays.stream(DashboardAttentionType.values())
            .map(DashboardAttentionType::severity)
            .toList();
    assertThat(severities).isSortedAccordingTo(Enum::compareTo);
  }
}
