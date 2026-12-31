package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionDateBasis;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionLot;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRound;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRoundOutcome;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.Fact;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.Query;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.domain.AuctionAttempt;
import com.greenhouse.backend.sales.auction.domain.AuctionAttemptStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionInspectionStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLine;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.direct.domain.DirectSaleChange;
import com.greenhouse.backend.sales.direct.domain.DirectSaleChangeType;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.support.DirectSaleFixtures;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Tag("work-e2e")
@Transactional
class SalesPerformancePostgresE2ETest extends WorkE2ETestBase {

  private static final LocalDate FROM = LocalDate.of(2040, 7, 1);
  private static final LocalDate TO = LocalDate.of(2040, 7, 31);

  @Autowired private EntityManager entityManager;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private SalesPerformanceApi performance;

  private int sequence;

  @Test
  void directSalesApplyAdjustmentsAndActiveReturnsOnly() {
    var variety = variety("덴드로비움", "Direct variety");
    var partner = partner("Direct buyer", PartnerType.WHOLESALE);
    var slip = directSlip(partner, LocalDate.of(2040, 7, 10), "출고 완료");
    var item = item(slip, variety, "2", 10, 1_000);
    var draft = directSlip(partner, LocalDate.of(2040, 7, 11), "작성중");
    item(draft, variety, "2", 5, 1_000);
    var canceled = directSlip(partner, LocalDate.of(2040, 7, 12), "출고 완료");
    item(canceled, variety, "2", 5, 1_000);
    canceled.updateSalesStatus("취소");
    var outside = directSlip(partner, LocalDate.of(2040, 8, 1), "출고 완료");
    item(outside, variety, "2", 5, 1_000);
    flushAndCopyDirectTerms();
    change(slip, item, DirectSaleChangeType.PRICE_ADJUSTMENT, null, 4, 1_000, 900, -400);
    change(slip, item, DirectSaleChangeType.RETURN, null, 3, 1_000, 0, -3_000);
    var revertedReturn = change(slip, item, DirectSaleChangeType.RETURN, null, 1, 1_000, 0, -1_000);
    change(slip, item, DirectSaleChangeType.CANCEL, revertedReturn, 1, 1_000, 0, 1_000);
    entityManager.flush();
    entityManager.clear();

    var facts = performance.collect(query(AuctionDateBasis.SHIPMENT, null));

    assertThat(facts)
        .containsExactly(
            new Fact(
                slip.getId(),
                SalesType.DIRECT,
                LocalDate.of(2040, 7, 10),
                partner.getId(),
                variety.getId(),
                "덴드로비움",
                SalesSpecGrade.of("덴드로비움", "2대"),
                6_600,
                7));
  }

  @Test
  void auctionDateBasisSelectsShipmentOrAuctionDateAndCountsOnlySoldQuantity() {
    var variety = variety("카틀레야", "Auction variety");
    var house = partner("Auction house", PartnerType.AUCTION_HOUSE);
    var shippedBefore =
        auctionSlip(
            house,
            variety,
            LocalDate.of(2040, 6, 30),
            "2",
            List.of(
                line(LocalDate.of(2040, 7, 2), 5, 1_000), line(LocalDate.of(2040, 7, 2), 3, 0)));
    var shippedInside =
        auctionSlip(
            house,
            variety,
            LocalDate.of(2040, 7, 31),
            "-",
            List.of(line(LocalDate.of(2040, 8, 2), 7, 1_000)));
    entityManager.flush();
    entityManager.clear();

    assertThat(performance.collect(query(AuctionDateBasis.SHIPMENT, null)))
        .containsExactly(
            new Fact(
                shippedInside.getId(),
                SalesType.AUCTION,
                LocalDate.of(2040, 7, 31),
                house.getId(),
                variety.getId(),
                "카틀레야",
                SalesSpecGrade.UNSPECIFIED,
                1_000,
                7));
    assertThat(performance.collect(query(AuctionDateBasis.AUCTION, null)))
        .containsExactly(
            new Fact(
                shippedBefore.getId(),
                SalesType.AUCTION,
                LocalDate.of(2040, 7, 2),
                house.getId(),
                variety.getId(),
                "카틀레야",
                SalesSpecGrade.of("카틀레야", "2송이"),
                1_000,
                5));
  }

  @ParameterizedTest
  @EnumSource(SalesType.class)
  void filtersBySalesTypePartnerVarietyAndGenus(SalesType salesType) {
    var dendro = variety("덴드로비움", "Filter dendro");
    var cattleya = variety("카틀레야", "Filter cattleya");
    var buyer = partner("Filter buyer", PartnerType.WHOLESALE);
    var house = partner("Filter house", PartnerType.AUCTION_HOUSE);
    var direct = directSlip(buyer, FROM, "출고 완료");
    item(direct, dendro, "1", 1, 100);
    item(direct, cattleya, "1", 1, 200);
    flushAndCopyDirectTerms();
    var auction = auctionSlip(house, dendro, FROM, "3", List.of(line(FROM.plusDays(1), 2, 300)));
    entityManager.flush();
    entityManager.clear();

    var facts =
        performance.collect(
            new Query(FROM, TO, AuctionDateBasis.SHIPMENT, salesType, null, null, null));
    assertThat(facts).allMatch(fact -> fact.salesType() == salesType);
    assertThat(facts).hasSize(salesType == SalesType.DIRECT ? 2 : 1);

    assertThat(
            performance.collect(
                new Query(FROM, TO, AuctionDateBasis.SHIPMENT, null, null, null, "덴드로비움")))
        .extracting(Fact::documentId)
        .containsExactlyInAnyOrder(direct.getId(), auction.getId());
    assertThat(
            performance.collect(
                new Query(FROM, TO, AuctionDateBasis.AUCTION, null, null, cattleya.getId(), null)))
        .extracting(Fact::amount)
        .containsExactly(200L);
    assertThat(
            performance.collect(
                new Query(FROM, TO, AuctionDateBasis.AUCTION, null, house.getId(), null, null)))
        .extracting(Fact::amount)
        .containsExactly(300L);
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 20})
  void usesFixedQueryCountRegardlessOfDocumentCount(int count) {
    var variety = variety("덴드로비움", "Count variety");
    var buyer = partner("Count buyer", PartnerType.WHOLESALE);
    var house = partner("Count house", PartnerType.AUCTION_HOUSE);
    for (int index = 0; index < count; index++) {
      item(directSlip(buyer, FROM, "출고 완료"), variety, "2", 1, 100);
    }
    flushAndCopyDirectTerms();
    for (int index = 0; index < count; index++) {
      auctionSlip(house, variety, FROM, "2", List.of(line(FROM, 1, 100)));
    }
    entityManager.flush();
    entityManager.clear();
    var statistics =
        entityManager.getEntityManagerFactory().unwrap(SessionFactory.class).getStatistics();

    for (var basis : AuctionDateBasis.values()) {
      statistics.clear();
      var facts = performance.collect(query(basis, null));
      assertThat(facts).hasSize(count * 2);
      // Direct: items, amount changes, returns. Auction: items and lot results.
      assertThat(statistics.getPrepareStatementCount()).isEqualTo(5L);
    }
  }

  @Test
  void auctionLotsAreSelectedByShipmentDateWithTheirRounds() {
    var variety = variety("덴드로비움", "Round variety");
    var house = partner("Round house", PartnerType.AUCTION_HOUSE);
    auctionSlip(house, variety, FROM.minusDays(1), "2", List.of(line(FROM, 10, 1_000)));
    auctionSlip(
        house,
        variety,
        TO,
        "2",
        List.of(line(TO.plusDays(1), 10, 0), line(TO.plusDays(3), 10, 900)));
    auctionSlip(house, variety, TO, "-", List.of());
    entityManager.flush();
    entityManager.clear();

    // The auction date basis does not move a lot into or out of the period.
    var lots =
        performance.collectAuctionLots(
            new Query(FROM, TO, AuctionDateBasis.AUCTION, null, null, variety.getId(), null));

    assertThat(lots)
        .extracting(AuctionLot::shipmentDate, AuctionLot::spec, AuctionLot::rounds)
        .containsExactlyInAnyOrder(
            tuple(
                TO,
                SalesSpecGrade.of("덴드로비움", "2대"),
                List.of(
                    new AuctionRound(TO.plusDays(1), AuctionRoundOutcome.FAILED, 0, 0),
                    new AuctionRound(TO.plusDays(3), AuctionRoundOutcome.SOLD_OUT, 10, 900))),
            tuple(TO, SalesSpecGrade.UNSPECIFIED, List.of()));
    assertThat(
            performance.collectAuctionLots(
                new Query(
                    FROM,
                    TO,
                    AuctionDateBasis.SHIPMENT,
                    SalesType.DIRECT,
                    null,
                    variety.getId(),
                    null)))
        .isEmpty();
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 20})
  void readsAuctionRoundsWithFixedQueryCount(int count) {
    var variety = variety("덴드로비움", "Round count variety");
    var house = partner("Round count house", PartnerType.AUCTION_HOUSE);
    for (int index = 0; index < count; index++) {
      auctionSlip(house, variety, FROM, "2", List.of(line(FROM, 5, 100), line(FROM, 5, 0)));
    }
    entityManager.flush();
    entityManager.clear();
    var statistics =
        entityManager.getEntityManagerFactory().unwrap(SessionFactory.class).getStatistics();
    statistics.clear();

    assertThat(performance.collectAuctionLots(query(AuctionDateBasis.SHIPMENT, null)))
        .hasSize(count);
    // Items, attempts with result lines, shipped quantities.
    assertThat(statistics.getPrepareStatementCount()).isEqualTo(3L);
  }

  // The HTTP request reads on its own connection, so the variety must be committed.
  @Test
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  void varietyStatsHttpContractBindsFiltersAndReportsMissingVariety() throws Exception {
    var missing = get("/api/analytics/varieties/999999999/sales-stats");
    assertThat(missing.status()).isEqualTo(404);

    long varietyId =
        jdbc.queryForObject(
            "insert into varieties (code, genus, name, is_active, created_at, updated_at) values"
                + " ('SP-HTTP', '덴드로비움', 'HTTP variety', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
                + " returning id",
            Long.class);
    var ok =
        get(
            "/api/analytics/varieties/"
                + varietyId
                + "/sales-stats?from=2040-07-01&to=2040-07-31&spec=-&auctionDateBasis=AUCTION"
                + "&auctionAmount=NET_OF_COMMISSION&salesType=AUCTION&partnerId=1");
    assertThat(ok.status()).isEqualTo(200);
    assertThat(ok.data().path("varietyId").asLong()).isEqualTo(varietyId);
    assertThat(ok.data().path("auctionDateBasis").asText()).isEqualTo("AUCTION");
    assertThat(ok.data().path("weeks").isArray()).isTrue();
    assertThat(ok.data().path("auction").path("total").path("lotCount").asLong()).isZero();
    assertThat(
            get("/api/analytics/varieties/"
                    + varietyId
                    + "/sales-stats?from=2037-01-01&to=2040-01-02")
                .status())
        .isEqualTo(400);
  }

  @Test
  void httpContractBindsSingleValueFiltersAndRejectsInvalidValues() throws Exception {
    var ok =
        get(
            "/api/analytics/sales-performance?from=2040-07-01&to=2040-07-31&groupBy=VARIETY_SPEC"
                + "&auctionDateBasis=AUCTION&auctionAmount=NET_OF_COMMISSION&salesType=AUCTION"
                + "&partnerId=1&varietyId=1&genus=%EC%B9%B4%ED%8B%80%EB%A0%88%EC%95%BC");
    assertThat(ok.status()).isEqualTo(200);
    assertThat(ok.data().path("groupBy").asText()).isEqualTo("VARIETY_SPEC");
    assertThat(ok.data().path("auctionDateBasis").asText()).isEqualTo("AUCTION");
    assertThat(ok.data().path("auctionCommissionRate").decimalValue()).isEqualByComparingTo("0.07");
    assertThat(ok.data().path("rows").isArray()).isTrue();

    for (var query :
        List.of(
            "groupBy=WEEK",
            "auctionAmount=NET",
            "from=2040-08-01&to=2040-07-01",
            "from=2037-01-01&to=2040-01-02")) {
      var result = get("/api/analytics/sales-performance?" + query);
      assertThat(result.status()).as(query).isEqualTo(400);
      assertThat(result.body().path("error").path("code").asText())
          .as(query)
          .isEqualTo("VALIDATION_ERROR");
    }
  }

  private Query query(AuctionDateBasis basis, SalesType salesType) {
    return new Query(FROM, TO, basis, salesType, null, null, null);
  }

  private Variety variety(String genus, String name) {
    var variety =
        new Variety(
            "SP-" + (++sequence), genus, name + " " + sequence, null, null, true, null, null);
    entityManager.persist(variety);
    return variety;
  }

  private BusinessPartner partner(String name, PartnerType type) {
    var partner = new BusinessPartner(name + " " + (++sequence), type, null, null, null, null);
    entityManager.persist(partner);
    return partner;
  }

  private SalesSlip directSlip(BusinessPartner partner, LocalDate date, String status) {
    var slip =
        new SalesSlip(date, SalesType.DIRECT, null, partner.getId(), "미입금", status, null, null);
    entityManager.persist(slip);
    return slip;
  }

  private SalesSlipItem item(
      SalesSlip slip, Variety variety, String spec, int quantity, int unitPrice) {
    var item =
        new SalesSlipItem(
            null, variety.getName(), variety.getGenus(), spec, quantity, unitPrice, null);
    item.assignVariety(variety.getId());
    slip.addItem(item);
    DirectSaleFixtures.refreshProjection(slip);
    entityManager.persist(item);
    return item;
  }

  private void flushAndCopyDirectTerms() {
    entityManager.flush();
    DirectSaleFixtures.copyAllTerms(jdbc);
  }

  private DirectSaleChange change(
      SalesSlip slip,
      SalesSlipItem item,
      DirectSaleChangeType type,
      DirectSaleChange canceled,
      int quantity,
      int previousUnitPrice,
      int nextUnitPrice,
      long amountDelta) {
    var change =
        new DirectSaleChange(
            slip.getId(),
            item.getId(),
            type,
            null,
            canceled == null ? null : canceled.getId(),
            quantity,
            previousUnitPrice,
            nextUnitPrice,
            amountDelta,
            0,
            slip.getSaleDate(),
            "test",
            "performance-" + (++sequence),
            "fingerprint",
            LocalDateTime.of(2040, 7, 20, 0, 0));
    entityManager.persist(change);
    entityManager.flush();
    return change;
  }

  private record Line(LocalDate date, int quantity, int amount) {}

  private static Line line(LocalDate date, int quantity, int amount) {
    return new Line(date, quantity, amount);
  }

  private SalesSlip auctionSlip(
      BusinessPartner house, Variety variety, LocalDate date, String spec, List<Line> lines) {
    var shipment = new AuctionShipment(date, house.getId(), house.getPartnerType());
    var lot = new AuctionShipmentLot(variety.getName(), variety.getName(), spec, 1, 10);
    int attemptNo = 0;
    for (var line : lines) {
      var attempt =
          new AuctionAttempt(
              line.date(),
              ++attemptNo,
              line.amount() > 0 ? AuctionAttemptStatus.SOLD : AuctionAttemptStatus.FAILED,
              null,
              null);
      attempt.addResultLine(
          new AuctionResultLine(
              line.date(),
              spec,
              line.quantity(),
              line.quantity() == 0 ? 0 : line.amount() / line.quantity(),
              line.amount(),
              null,
              AuctionInspectionStatus.NORMAL));
      lot.addAttempt(attempt);
    }
    shipment.addLot(lot);
    entityManager.persist(shipment);
    entityManager.flush();
    var slip =
        new SalesSlip(
            date, SalesType.AUCTION, shipment.getId(), house.getId(), "정산 대기", "출하 완료", null, null);
    var item =
        new SalesSlipItem(lot.getId(), variety.getName(), variety.getGenus(), spec, 10, 0, 0, null);
    item.assignVariety(variety.getId());
    slip.addItem(item);
    entityManager.persist(slip);
    return slip;
  }
}
