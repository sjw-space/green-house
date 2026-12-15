package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.dashboard.application.DashboardQueryService;
import com.greenhouse.backend.farm.orchid.domain.OrchidGroup;
import com.greenhouse.backend.farm.structure.domain.BedZone;
import com.greenhouse.backend.farm.structure.domain.BedZoneSide;
import com.greenhouse.backend.farm.structure.domain.House;
import com.greenhouse.backend.farm.structure.domain.PhysicalBed;
import com.greenhouse.backend.sales.api.auction.AuctionMetricsApi;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionTrackingService;
import com.greenhouse.backend.sales.auction.domain.AuctionAttemptStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionFollowUpMethod;
import com.greenhouse.backend.sales.auction.domain.AuctionInspectionStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionLotStage;
import com.greenhouse.backend.sales.auction.domain.AuctionLotStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLineInput;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.support.DirectSaleFixtures;
import com.greenhouse.backend.work.api.operation.WorkSourceScopeType;
import com.greenhouse.backend.work.api.operation.WorkTypeTemplate;
import com.greenhouse.backend.work.operation.domain.WorkOperation;
import com.greenhouse.backend.work.operation.domain.WorkType;
import jakarta.persistence.EntityManagerFactory;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class DashboardOverviewIntegrationTests extends FarmFixtureIntegrationTest {

  @Autowired private Clock clock;

  @Autowired private DashboardQueryService dashboardQueryService;

  @Autowired private EntityManagerFactory entityManagerFactory;

  @Autowired private AuctionMetricsApi auctionMetrics;

  @Autowired private AuctionTrackingService auctionTrackingService;

  @Test
  void returnsOverviewCountsForTheDashboard() throws Exception {
    var today = TimeConfig.farmToday(clock);
    var zone = zoneOf(5);
    persistGroup(zone, "주의", 40);
    persistGroup(zoneOf(7), "이상", 10);
    persistGroup(zoneOf(7), "병해충", 5);
    persistGroup(zone, "폐기", 3);
    persistGroup(zone, "정상", 0);

    var partner = new BusinessPartner("대시보드 거래처", PartnerType.WHOLESALE, null, null, null, null);
    fixtureEntityManager.persist(partner);
    fixtureEntityManager.persist(slip(today, partner, "출고 완료", 2, 1000));
    fixtureEntityManager.persist(slip(today.minusMonths(2), partner, "출고 완료", 3, 1000));
    fixtureEntityManager.persist(slip(today, partner, "작성중", 7, 1000));

    var workType =
        new WorkType("DASHBOARD_MEMO", "대시보드 메모", WorkTypeTemplate.MEMO, false, false, true, 200);
    fixtureEntityManager.persist(workType);
    var planned = operation(workType, "예정 작업", today.plusDays(2));
    var started = operation(workType, "진행 작업", today);
    started.start(LocalDateTime.of(2026, 1, 1, 0, 0));
    var completed = operation(workType, "완료 작업", today.minusDays(1));
    completed.complete(LocalDateTime.of(2026, 1, 1, 0, 0));
    var canceled = operation(workType, "취소 작업", today.plusDays(5));
    canceled.cancel(LocalDateTime.of(2026, 1, 1, 0, 0));
    for (var operation : new WorkOperation[] {planned, started, completed, canceled}) {
      fixtureEntityManager.persist(operation);
    }
    var auctionHouse =
        new BusinessPartner("대시보드 경매장", PartnerType.AUCTION_HOUSE, null, null, null, null);
    fixtureEntityManager.persist(auctionHouse);
    var shipment = new AuctionShipment(today, auctionHouse.getId(), auctionHouse.getPartnerType());
    shipment.addLot(new AuctionShipmentLot("난", "대기 품종", "특", 1, 10));
    var partiallySold = new AuctionShipmentLot("난", "일부 낙찰 품종", "특", 1, 10);
    partiallySold.applyResult(4, 0, false, false, LocalDateTime.of(2026, 1, 1, 0, 0));
    shipment.addLot(partiallySold);
    fixtureEntityManager.persist(shipment);
    fixtureEntityManager.flush();

    mockMvc
        .perform(get("/api/dashboard/overview"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.businessDate").value(today.toString()))
        .andExpect(jsonPath("$.data.periodFrom").value(today.withDayOfMonth(1).toString()))
        .andExpect(jsonPath("$.data.attention.length()").value(6))
        .andExpect(jsonPath("$.data.attention[0].type").value("ABNORMAL_ORCHID_GROUPS"))
        .andExpect(jsonPath("$.data.attention[0].severity").value("CRITICAL"))
        .andExpect(jsonPath("$.data.attention[0].count").value(2))
        .andExpect(jsonPath("$.data.attention[2].type").value("WARNING_ORCHID_GROUPS"))
        .andExpect(jsonPath("$.data.attention[2].count").value(1))
        .andExpect(jsonPath("$.data.attention[4].type").value("DRAFT_SALES_SLIPS"))
        .andExpect(jsonPath("$.data.attention[4].count").value(1))
        .andExpect(jsonPath("$.data.attention[5].type").value("OPEN_WORK_OPERATIONS"))
        .andExpect(jsonPath("$.data.attention[5].count").value(2))
        .andExpect(jsonPath("$.data.farm.houseCount").value(15))
        .andExpect(jsonPath("$.data.farm.physicalBedCount").value(45))
        .andExpect(jsonPath("$.data.farm.bedZoneCount").value(90))
        .andExpect(jsonPath("$.data.farm.orchidGroupCount").value(6))
        .andExpect(jsonPath("$.data.farm.totalQuantity").value(955))
        .andExpect(jsonPath("$.data.farm.normalGroupCount").value(3))
        .andExpect(jsonPath("$.data.farm.warningGroupCount").value(1))
        .andExpect(jsonPath("$.data.farm.abnormalGroupCount").value(2))
        .andExpect(jsonPath("$.data.houses.length()").value(15))
        .andExpect(jsonPath("$.data.houses[0].houseNumber").value(1))
        .andExpect(jsonPath("$.data.houses[0].firstPhysicalBedId").isNumber())
        .andExpect(jsonPath("$.data.houses[2].orchidGroupCount").value(3))
        .andExpect(jsonPath("$.data.houses[4].warningGroupCount").value(1))
        .andExpect(jsonPath("$.data.houses[4].orchidGroupCount").value(1))
        .andExpect(jsonPath("$.data.houses[6].abnormalGroupCount").value(2))
        .andExpect(jsonPath("$.data.sales.completedSlipCount").value(1))
        .andExpect(jsonPath("$.data.sales.salesAmount").value(2000))
        .andExpect(jsonPath("$.data.sales.draftSlipCount").value(1))
        .andExpect(jsonPath("$.data.sales.unpaidSlipCount").value(2))
        .andExpect(jsonPath("$.data.sales.unpaidAmount").value(5000))
        // Every remainder still at the market counts, including a partially sold lot's.
        .andExpect(jsonPath("$.data.auction.waitingQuantity").value(16))
        .andExpect(jsonPath("$.data.work.inProgressCount").value(1))
        .andExpect(jsonPath("$.data.work.plannedCount").value(1))
        .andExpect(
            jsonPath("$.data.work.latestCompletedWorkDate").value(today.minusDays(1).toString()))
        .andExpect(jsonPath("$.data.work.recentOperations.length()").value(3))
        .andExpect(jsonPath("$.data.work.recentOperations[0].title").value("예정 작업"))
        .andExpect(jsonPath("$.data.work.recentOperations[0].status").value("PLANNED"));
  }

  @Test
  void reviewCountsOnlyLotsWithOpenReviewItems() {
    var today = TimeConfig.farmToday(clock);
    var at = LocalDateTime.of(2026, 1, 1, 0, 0);
    var auctionHouse =
        new BusinessPartner("검수 경매장", PartnerType.AUCTION_HOUSE, null, null, null, null);
    fixtureEntityManager.persist(auctionHouse);
    var shipment = new AuctionShipment(today, auctionHouse.getId(), auctionHouse.getPartnerType());
    var inferred = lot();
    inferred.recordResult(today, null, AuctionAttemptStatus.RETURN_INFERRED, null, null, null, at);
    var confirmed = lot();
    confirmed.recordResult(today, null, AuctionAttemptStatus.RETURN_INFERRED, null, null, null, at);
    confirmed.confirmReturn(10, today, null, null, at);
    var matchFailed = lot();
    matchFailed.recordResult(
        today,
        null,
        AuctionAttemptStatus.SOLD,
        List.of(
            new AuctionResultLineInput("특", 10, 1_000, null, AuctionInspectionStatus.MATCH_FAILED)),
        null,
        null,
        at);
    var returning = lot();
    returning.recordResult(today, null, AuctionAttemptStatus.FAILED, null, null, null, at);
    returning.decideFollowUp(AuctionFollowUpMethod.FARM_RETURN, false, null, "농장 반환", at);
    for (var lot : new AuctionShipmentLot[] {inferred, confirmed, matchFailed, returning}) {
      shipment.addLot(lot);
    }
    fixtureEntityManager.persist(shipment);
    fixtureEntityManager.flush();

    assertThat(confirmed.getCurrentStatus()).isEqualTo(AuctionLotStatus.RETURNED);
    assertThat(confirmed.hasOpenReview()).isFalse();
    var backlog = auctionMetrics.getBacklog();
    assertThat(backlog.reviewRequiredLotCount()).isEqualTo(2);
    // Only a farm-return decision makes a lot return pending; an inference is a review.
    assertThat(backlog.returnPendingLotCount()).isEqualTo(1);
    assertThat(returning.stage(returning.getAttempts())).isEqualTo(AuctionLotStage.RETURN_PENDING);
    assertThat(inferred.stage(inferred.getAttempts())).isEqualTo(AuctionLotStage.REAUCTION_WAITING);
    assertThat(auctionTrackingService.getSummary().reviewRequiredCount()).isEqualTo(2);
  }

  private AuctionShipmentLot lot() {
    return new AuctionShipmentLot("난", "검수 품종", "특", 1, 10);
  }

  @Test
  void overviewQueryCountDoesNotGrowWithHousesOrGroups() {
    long before = countStatements();

    for (int number = 16; number <= 25; number++) {
      var house = new House(number, number + "동");
      var bed = new PhysicalBed(1, 1);
      bed.updatePositionUnits(BigDecimal.valueOf(24), "칸");
      var zone = new BedZone("1다이 좌", BedZoneSide.LEFT, 1);
      bed.addBedZone(zone);
      house.addPhysicalBed(bed);
      fixtureEntityManager.persist(house);
      persistGroup(zone, number % 2 == 0 ? "주의" : "이상", 10);
      persistGroup(zone, "정상", 10);
    }
    fixtureEntityManager.flush();

    assertThat(countStatements()).isEqualTo(before);
  }

  private long countStatements() {
    fixtureEntityManager.flush();
    fixtureEntityManager.clear();
    var statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    statistics.clear();
    dashboardQueryService.getOverview();
    return statistics.getPrepareStatementCount();
  }

  private BedZone zoneOf(int houseNumber) {
    return houseRepository.findAll().stream()
        .filter(house -> house.getNumber() == houseNumber)
        .findFirst()
        .orElseThrow()
        .getPhysicalBeds()
        .getFirst()
        .getBedZones()
        .getFirst();
  }

  private void persistGroup(BedZone zone, String status, int quantity) {
    fixtureEntityManager.persist(
        new OrchidGroup(
            zone,
            "카틀레야",
            "대시보드 품종",
            quantity,
            "4치",
            1,
            status,
            99,
            BigDecimal.ZERO,
            BigDecimal.ONE));
  }

  private SalesSlip slip(
      LocalDate saleDate, BusinessPartner partner, String status, int quantity, int unitPrice) {
    var slip =
        new SalesSlip(saleDate, SalesType.DIRECT, null, partner.getId(), "미입금", status, null, null);
    slip.addItem(new SalesSlipItem(null, "대시보드 품종", "카틀레야", null, quantity, unitPrice, null));
    DirectSaleFixtures.refreshProjection(slip);
    return slip;
  }

  private WorkOperation operation(WorkType workType, String title, LocalDate date) {
    return new WorkOperation(
        workType,
        title,
        date,
        null,
        WorkSourceScopeType.FARM,
        null,
        null,
        null,
        "테스터",
        null,
        LocalDateTime.of(2026, 1, 1, 0, 0));
  }
}
