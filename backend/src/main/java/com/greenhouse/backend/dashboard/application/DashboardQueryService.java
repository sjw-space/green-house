package com.greenhouse.backend.dashboard.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.dashboard.domain.DashboardAttentionType;
import com.greenhouse.backend.dashboard.dto.DashboardAttentionResponse;
import com.greenhouse.backend.dashboard.dto.DashboardAuctionResponse;
import com.greenhouse.backend.dashboard.dto.DashboardFarmResponse;
import com.greenhouse.backend.dashboard.dto.DashboardHouseResponse;
import com.greenhouse.backend.dashboard.dto.DashboardOverviewResponse;
import com.greenhouse.backend.dashboard.dto.DashboardSalesResponse;
import com.greenhouse.backend.dashboard.dto.DashboardSummaryResponse;
import com.greenhouse.backend.dashboard.dto.DashboardWorkOperationResponse;
import com.greenhouse.backend.dashboard.dto.DashboardWorkResponse;
import com.greenhouse.backend.farm.api.status.FarmMetricsApi;
import com.greenhouse.backend.sales.api.auction.AuctionMetricsApi;
import com.greenhouse.backend.sales.api.document.SalesMetricsApi;
import com.greenhouse.backend.work.api.operation.WorkOperationMetricsApi;
import java.time.Clock;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class DashboardQueryService {

  static final int RECENT_WORK_LIMIT = 5;

  private final FarmMetricsApi farmMetricsReader;

  private final SalesMetricsApi salesMetrics;

  private final AuctionMetricsApi auctionMetrics;

  private final WorkOperationMetricsApi workMetrics;

  private final Clock clock;

  public DashboardSummaryResponse getSummary() {
    var snapshot = farmMetricsReader.getSnapshot();
    return new DashboardSummaryResponse(
        snapshot.houseCount(),
        snapshot.physicalBedCount(),
        snapshot.bedZoneCount(),
        snapshot.orchidGroupCount(),
        snapshot.warningCount(),
        0,
        null);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public DashboardOverviewResponse getOverview() {
    var businessDate = TimeConfig.farmToday(clock);
    var periodFrom = businessDate.withDayOfMonth(1);
    var farm = farmMetricsReader.getOverview();
    var statusCounts = farm.statusCounts();
    var outstanding = salesMetrics.outstanding();
    var draftSlipCount = salesMetrics.countDraftSlips();
    var backlog = auctionMetrics.getBacklog();
    var board = workMetrics.getBoard(RECENT_WORK_LIMIT);

    var attention =
        List.of(
            DashboardAttentionResponse.of(
                DashboardAttentionType.ABNORMAL_ORCHID_GROUPS, statusCounts.abnormal()),
            DashboardAttentionResponse.of(
                DashboardAttentionType.AUCTION_REVIEW_REQUIRED, backlog.reviewRequiredLotCount()),
            DashboardAttentionResponse.of(
                DashboardAttentionType.WARNING_ORCHID_GROUPS, statusCounts.warning()),
            DashboardAttentionResponse.of(
                DashboardAttentionType.AUCTION_RETURN_PENDING, backlog.returnPendingLotCount()),
            DashboardAttentionResponse.of(DashboardAttentionType.DRAFT_SALES_SLIPS, draftSlipCount),
            DashboardAttentionResponse.of(
                DashboardAttentionType.OPEN_WORK_OPERATIONS,
                board.inProgressCount() + board.plannedCount()));

    return new DashboardOverviewResponse(
        businessDate,
        periodFrom,
        businessDate,
        attention,
        new DashboardFarmResponse(
            farm.houseCount(),
            farm.physicalBedCount(),
            farm.bedZoneCount(),
            farm.orchidGroupCount(),
            farm.totalQuantity(),
            statusCounts.normal(),
            statusCounts.warning(),
            statusCounts.abnormal()),
        farm.houses().stream()
            .map(
                house ->
                    new DashboardHouseResponse(
                        house.houseId(),
                        house.houseNumber(),
                        house.houseName(),
                        house.firstPhysicalBedId(),
                        house.orchidGroupCount(),
                        house.warningGroupCount(),
                        house.abnormalGroupCount()))
            .toList(),
        new DashboardSalesResponse(
            salesMetrics.countCompletedSlips(periodFrom, businessDate),
            salesMetrics.sumSales(periodFrom, businessDate),
            draftSlipCount,
            outstanding.slipCount(),
            outstanding.amount()),
        new DashboardAuctionResponse(
            backlog.waitingQuantity(),
            backlog.reviewRequiredLotCount(),
            backlog.returnPendingLotCount()),
        new DashboardWorkResponse(
            board.inProgressCount(),
            board.plannedCount(),
            board.latestCompletedWorkDate(),
            board.recentRecords().stream()
                .map(
                    record ->
                        new DashboardWorkOperationResponse(
                            record.id(),
                            record.workDate(),
                            record.workType(),
                            record.workTypeTemplate(),
                            record.title(),
                            record.status()))
                .toList()));
  }
}
