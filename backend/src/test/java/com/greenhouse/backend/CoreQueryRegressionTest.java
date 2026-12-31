package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.orchid.application.OrchidGroupReader;
import com.greenhouse.backend.farm.orchid.domain.OrchidGroup;
import com.greenhouse.backend.farm.orchid.repository.OrchidGroupRepository;
import com.greenhouse.backend.farm.status.application.FarmStatusService;
import com.greenhouse.backend.farm.structure.domain.BedZone;
import com.greenhouse.backend.farm.structure.domain.BedZoneSide;
import com.greenhouse.backend.farm.structure.domain.House;
import com.greenhouse.backend.farm.structure.domain.PhysicalBed;
import com.greenhouse.backend.farm.structure.repository.HouseRepository;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionTrackingService;
import com.greenhouse.backend.sales.auction.domain.AuctionAttempt;
import com.greenhouse.backend.sales.auction.domain.AuctionAttemptStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionInspectionStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionLotAction;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLine;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentRepository;
import com.greenhouse.backend.sales.document.application.SalesQueryService;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.document.domain.SalesSlipItemAllocation;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import com.greenhouse.backend.support.DirectSaleFixtures;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@Transactional
class CoreQueryRegressionTest {
  @Autowired JdbcTemplate jdbc;

  @Autowired FarmStatusService farmStatusService;

  @Autowired OrchidGroupReader orchidGroupReader;

  @Autowired AuctionTrackingService auctionTrackingService;

  @Autowired SalesQueryService salesQueryService;

  @Autowired HouseRepository houseRepository;

  @Autowired OrchidGroupRepository orchidGroupRepository;

  @Autowired AuctionShipmentRepository auctionShipmentRepository;

  @Autowired BusinessPartnerRepository partnerRepository;

  @Autowired SalesSlipRepository salesSlipRepository;

  @Autowired EntityManager entityManager;

  @Autowired EntityManagerFactory entityManagerFactory;

  @Test
  void farmViewportUsesFixedQueryCount() {
    createOrchidGroup(901, "회귀 품종", 20);

    long queryCount = measure(() -> farmStatusService.getOrchidManagementViewport(null, 2));

    assertThat(queryCount).isLessThanOrEqualTo(3L);
  }

  @Test
  void salesAndPaymentTargetSearchUseTheExistingDocumentId() {
    var partner =
        partnerRepository.save(
            new BusinessPartner("ID 검색 거래처", PartnerType.WHOLESALE, null, null, null, null));
    var date = LocalDate.of(2046, 1, 1);
    var first =
        new SalesSlip(date, SalesType.DIRECT, null, partner.getId(), "미입금", "출고 완료", null, null);
    first.addItem(new SalesSlipItem(null, "검색 품목", null, null, 1, 1000, null));
    DirectSaleFixtures.refreshProjection(first);
    salesSlipRepository.saveAndFlush(first);
    DirectSaleFixtures.copyTerms(jdbc, first.getId());
    var second =
        new SalesSlip(date, SalesType.DIRECT, null, partner.getId(), "미입금", "출고 완료", null, null);
    second.addItem(new SalesSlipItem(null, "다른 품목", null, null, 1, 1000, null));
    DirectSaleFixtures.refreshProjection(second);
    salesSlipRepository.saveAndFlush(second);
    DirectSaleFixtures.copyTerms(jdbc, second.getId());
    assertThat(
            salesQueryService
                .getSalesSlipPage(null, date, date, null, null, first.getId().toString(), 0, 10)
                .content())
        .extracting(row -> row.id())
        .containsExactly(first.getId());
    assertThat(
            salesSlipRepository
                .findPaymentTargets(
                    partner.getId(), first.getId().toString(), PageRequest.of(0, 10))
                .getContent())
        .extracting(SalesSlip::getId)
        .containsExactly(first.getId());
    assertThat(
            salesQueryService
                .getSalesSlipPage(null, date, date, null, null, "999999999999999999999999", 0, 10)
                .totalElements())
        .isZero();
  }

  @Test
  void salesSearchFindsSlipsContainingTheVariety() {
    var partner =
        partnerRepository.save(
            new BusinessPartner("품종 검색 거래처", PartnerType.WHOLESALE, null, null, null, null));
    var renamed = new Variety("SLIP-SEARCH-1", "덴드로비움", "죽엽새이름", "죽도별칭", null, false, null, null);
    var other = new Variety("SLIP-SEARCH-2", "카틀레야", "무관품종", null, null, true, null, null);
    entityManager.persist(renamed);
    entityManager.persist(other);
    var date = LocalDate.of(2046, 3, 1);
    // Written before the rename: only the link leads to the current name.
    var linked = varietySlip(date, partner.getId(), List.of("옛이름", "옛이름 특"), renamed.getId());
    var written = varietySlip(date, partner.getId(), List.of("다른 품목", "Snow%White"), null);
    varietySlip(date, partner.getId(), List.of("무관품종"), other.getId());

    assertThat(searchSlipIds(date, "죽엽새")).containsExactly(linked);
    assertThat(searchSlipIds(date, "죽도별칭")).containsExactly(linked);
    assertThat(searchSlipIds(date, " 옛이름 ")).containsExactly(linked);
    assertThat(searchSlipIds(date, "snow%w")).containsExactly(written);
    assertThat(searchSlipIds(date, "s%white")).isEmpty();
    assertThat(searchSlipIds(date, "SLIP-SEARCH-1")).isEmpty();
    assertThat(
            salesQueryService
                .getSalesSlipPage(null, date, date, null, null, "죽엽새", 0, 10, SalesType.AUCTION)
                .totalElements())
        .isZero();
  }

  @Test
  void salesSearchFindsSlipItemAndInternalMemos() {
    var partner =
        partnerRepository.save(
            new BusinessPartner("메모 검색 거래처", PartnerType.WHOLESALE, null, null, null, null));
    var date = LocalDate.of(2046, 4, 1);
    var slip =
        new SalesSlip(
            date, SalesType.DIRECT, null, partner.getId(), "미입금", "출고 완료", null, "Slip 전달");
    slip.updateInternalMemo("Internal 단가 확인");
    slip.addItem(new SalesSlipItem(null, "품목", null, null, 1, 1000, "Item 꽃대 둘"));
    slip.addItem(new SalesSlipItem(null, "품목", null, null, 1, 1000, "Item 꽃대 셋"));
    DirectSaleFixtures.refreshProjection(slip);
    salesSlipRepository.saveAndFlush(slip);
    DirectSaleFixtures.copyTerms(jdbc, slip.getId());
    varietySlip(date, partner.getId(), List.of("메모 없는 품목"), null);

    for (var keyword : List.of("slip 전달", "internal 단가", "item 꽃대", "꽃대 셋")) {
      assertThat(searchSlipIds(date, keyword)).as(keyword).containsExactly(slip.getId());
    }
    assertThat(searchSlipIds(date, "없는 메모")).isEmpty();
  }

  private Long varietySlip(LocalDate date, Long partnerId, List<String> names, Long varietyId) {
    var slip = new SalesSlip(date, SalesType.DIRECT, null, partnerId, "미입금", "출고 완료", null, null);
    for (var name : names) {
      var item = new SalesSlipItem(null, name, null, null, 1, 1000, null);
      if (varietyId != null) item.assignVariety(varietyId);
      slip.addItem(item);
    }
    DirectSaleFixtures.refreshProjection(slip);
    salesSlipRepository.saveAndFlush(slip);
    DirectSaleFixtures.copyTerms(jdbc, slip.getId());
    return slip.getId();
  }

  private List<Long> searchSlipIds(LocalDate date, String keyword) {
    var page = salesQueryService.getSalesSlipPage(null, date, date, null, null, keyword, 0, 10);
    var ids = page.content().stream().map(row -> row.id()).toList();
    assertThat(page.totalElements()).isEqualTo(ids.size());
    return ids;
  }

  @ParameterizedTest
  @CsvSource({"0,0", "1,1", "500,1", "501,2"})
  void farmStateValuesAreLoadedInBoundedBatchesWithoutLazyQueries(int count, long expectedQueries) {
    var ids = new ArrayList<Long>();
    for (int index = 0; index < count; index++) {
      ids.add(createOrchidGroup(10_000 + index, "상태 계약 " + index, 20).getId());
    }
    if (!ids.isEmpty()) ids.add(ids.getFirst());
    long queryCount =
        measure(
            () -> {
              var states = orchidGroupReader.getStates(ids.reversed());
              entityManager.clear();
              assertThat(states).hasSize(count);
              for (int index = 0; index < count; index++) {
                var state = states.get(ids.get(index));
                assertThat(state.varietyId()).isNull();
                assertThat(state.varietyName()).isEqualTo("상태 계약 " + index);
                assertThat(state.houseNumber()).isEqualTo(10_000 + index);
                assertThat(state.availableQuantity()).isEqualTo(20);
              }
            });
    assertThat(queryCount).isEqualTo(expectedQueries);
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 10, 50})
  void salesSelectionFiltersBlockedStockWithoutAmplifyingQueries(int count) {
    var expectedIds = new ArrayList<Long>();
    for (int index = 0; index < count; index++) {
      expectedIds.add(createOrchidGroup(20_000 + index * 2, "판매 선택 회귀", 20).getId());
      var blocked = createOrchidGroup(20_001 + index * 2, "판매 선택 회귀", 20);
      blocked.correctQuantityAndStatus(20, "병해충");
    }
    long queries =
        measure(
            () -> {
              var selected = orchidGroupReader.searchSellable("판매 선택 회귀", null, "");
              assertThat(selected)
                  .extracting(row -> row.id())
                  .containsExactlyInAnyOrderElementsOf(expectedIds);
              assertThat(selected)
                  .allSatisfy(
                      row -> {
                        assertThat(row.status()).isEqualTo("정상");
                        assertThat(row.availableQuantity()).isEqualTo(20);
                      });
            });
    assertThat(queries).isEqualTo(1L);
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 10, 50})
  void auctionLotPageUsesFixedQueryCount(int count) {
    BusinessPartner auctionHouse =
        partnerRepository.save(
            new BusinessPartner("회귀 경매장", PartnerType.AUCTION_HOUSE, null, null, null, null));
    AuctionShipment shipment =
        new AuctionShipment(
            LocalDate.of(2030, 2, 1), auctionHouse.getId(), auctionHouse.getPartnerType());
    for (int index = 0; index < count; index++) {
      AuctionShipmentLot lot = new AuctionShipmentLot("난", "품종 " + index, "특", 1, 10);
      AuctionAttempt attempt =
          new AuctionAttempt(LocalDate.of(2030, 2, 2), 1, AuctionAttemptStatus.SOLD, null, null);
      attempt.addResultLine(
          new AuctionResultLine(
              LocalDate.of(2030, 2, 2),
              "특",
              10,
              1_000,
              10_000,
              null,
              AuctionInspectionStatus.NORMAL));
      lot.addAttempt(attempt);
      lot.applyResult(10, false, LocalDateTime.of(2026, 9, 8, 1, 2));
      shipment.addLot(lot);
    }
    auctionShipmentRepository.save(shipment);

    long queryCount =
        measure(
            () -> {
              var page =
                  auctionTrackingService.getLots(
                      null, null, null, null, null, null, false, false, false, null, 0, count);
              assertThat(page.content()).hasSize(count);
              assertThat(page.content())
                  .allSatisfy(
                      lot -> {
                        assertThat(lot.availableActions())
                            .doesNotContain(AuctionLotAction.ADJUST_QUANTITY);
                        assertThat(lot.statusHistory().getFirst().previousSoldQuantity()).isZero();
                        assertThat(lot.statusHistory().getFirst().newSoldQuantity()).isEqualTo(10);
                      });
            });

    // One bulk lookup supplies current auction house names; review items and valid arrivals
    // for stage, review and action fields are one page-wide query each.
    assertThat(queryCount).isLessThanOrEqualTo(7L);
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 10, 50})
  void auctionDocumentLoadsCurrentLotSummariesInBulk(int count) {
    var partner =
        partnerRepository.save(
            new BusinessPartner("전표 경매장", PartnerType.AUCTION_HOUSE, null, null, null, null));
    var shipment =
        new AuctionShipment(LocalDate.of(2030, 2, 1), partner.getId(), partner.getPartnerType());
    for (int index = 0; index < count; index++) {
      var lot = new AuctionShipmentLot("난", "품종 " + index, "특", 1, 10);
      lot.applyResult(2, false, LocalDateTime.of(2030, 2, 2, 1, 0));
      shipment.addLot(lot);
    }
    auctionShipmentRepository.saveAndFlush(shipment);
    var slip =
        new SalesSlip(
            LocalDate.of(2030, 2, 1),
            SalesType.AUCTION,
            shipment.getId(),
            partner.getId(),
            "정산대기",
            SalesSlip.STATUS_AUCTION_SHIPMENT_COMPLETED,
            null,
            null);
    for (var lot : shipment.getLots()) {
      slip.addItem(new SalesSlipItem(lot.getId(), lot.getItemName(), null, "특", 10, 0, null));
    }
    salesSlipRepository.saveAndFlush(slip);
    long queries =
        measure(
            () -> {
              var document = salesQueryService.getSalesSlip(slip.getId());
              assertThat(document.items())
                  .hasSize(count)
                  .allSatisfy(
                      item -> {
                        assertThat(item.auctionShipmentLotId()).isNotNull();
                        assertThat(item.auctionLot()).isNotNull();
                        assertThat(item.auctionLot().stage()).isEqualTo("AWAITING_AUCTION");
                        assertThat(item.auctionLot().soldQuantity()).isEqualTo(2);
                        assertThat(item.auctionLot().waitingQuantity()).isEqualTo(8);
                        assertThat(item.auctionLot().returnedQuantity()).isZero();
                      });
            });
    // The stage adds one batch lookup of lots with results, whatever the lot count.
    assertThat(queries).isLessThanOrEqualTo(9L);
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 10, 50})
  void salesSlipDetailLoadsAllocationsAndActionsWithFixedQueryCount(int count) {
    BusinessPartner partner =
        partnerRepository.save(
            new BusinessPartner("회귀 거래처", PartnerType.WHOLESALE, null, null, null, null));
    SalesSlip slip =
        new SalesSlip(
            LocalDate.of(2030, 3, 1),
            SalesType.DIRECT,
            null,
            partner.getId(),
            "미입금",
            SalesSlip.STATUS_DRAFT,
            null,
            null);
    for (int index = 0; index < count; index++) {
      var group = createOrchidGroup(902 + index, "판매 회귀 품종 " + index, 20);
      var item = new SalesSlipItem(null, group.getVarietyName(), null, null, 2, 1_000, null);
      item.addAllocation(new SalesSlipItemAllocation(group.getId(), 2));
      slip.addItem(item);
      DirectSaleFixtures.refreshProjection(slip);
    }
    salesSlipRepository.save(slip);

    entityManager.flush();
    DirectSaleFixtures.copyTerms(jdbc, slip.getId());
    long queryCount =
        measure(
            () -> {
              var document = salesQueryService.getSalesSlip(slip.getId());
              assertThat(document.items())
                  .allSatisfy(item -> assertThat(item.auctionLot()).isNull());
            });

    // Root/items, allocations/snapshots, Farm states, partners and current financial facts
    // are loaded in bulk, independently of the item count.
    // One bulk Direct change-ledger read, independent of item count.
    assertThat(queryCount).isEqualTo(8L);
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 10, 50})
  void salesPageLoadsCurrentPartnerDetailsInOneBatch(int count) {
    var date = LocalDate.of(2041, 1, 1);
    for (int index = 0; index < count; index++) {
      var partner =
          partnerRepository.save(
              new BusinessPartner("이전 이름", PartnerType.WHOLESALE, null, null, null, null));
      salesSlipRepository.save(
          new SalesSlip(date, SalesType.DIRECT, null, partner.getId(), "미입금", "작성중", null, null));
      partner.update(
          "현재 이름 " + index, null, PartnerType.WHOLESALE, "대표 Search", "010-7890", "주소", "메모");
    }
    entityManager.flush();
    DirectSaleFixtures.copyAllTerms(jdbc);
    long queries =
        measure(
            () -> {
              var page =
                  salesQueryService.getSalesSlipPage(
                      null, date, date, null, null, "search", 0, 100);
              assertThat(page.totalElements()).isEqualTo(count);
              assertThat(page.content()).hasSize(count);
              for (int index = 0; index < count; index++) {
                var partner = page.content().get(index).partner();
                assertThat(partner.name()).isEqualTo("현재 이름 " + (count - index - 1));
                assertThat(partner.ownerName()).isEqualTo("대표 Search");
                assertThat(partner.phone()).isEqualTo("010-7890");
                assertThat(partner.address()).isEqualTo("주소");
                assertThat(partner.memo()).isEqualTo("메모");
              }
            });
    // One scalar search each in Partner and Variety, then bulk financial/partner reads, without
    // migration review
    // evidence.
    // One bulk Direct change-ledger read, independent of page size.
    // A first page smaller than the page size already shows the total, so no count query runs.
    assertThat(queries).isEqualTo(7);
    assertThat(
            salesQueryService
                .getSalesSlipPage(null, date, date, null, null, "7890", 0, 1)
                .totalElements())
        .isEqualTo(count);
    assertThat(
            salesQueryService
                .getSalesSlipPage(null, date, date, null, null, "현재 이름", 0, 1)
                .totalElements())
        .isEqualTo(count);
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 10, 50})
  void auctionPageKeepsConcatenatedSearchAndBatchesCurrentMarketNames(int count) {
    var date = LocalDate.of(2041, 2, 1);
    for (int index = 0; index < count; index++) {
      var house =
          partnerRepository.save(
              new BusinessPartner("이전 경매장", PartnerType.AUCTION_HOUSE, null, null, null, null));
      var shipment = new AuctionShipment(date, house.getId(), house.getPartnerType());
      shipment.addLot(new AuctionShipmentLot("난", "Cattleya", "A", null, 10));
      auctionShipmentRepository.save(shipment);
      house.update("Market " + index, null, PartnerType.AUCTION_HOUSE, null, null, null, null);
    }
    long queries =
        measure(
            () -> {
              var page =
                  auctionTrackingService.getLots(
                      date,
                      date,
                      null,
                      null,
                      null,
                      null,
                      false,
                      false,
                      false,
                      "cattleya market",
                      0,
                      100);
              assertThat(page.totalElements()).isEqualTo(count);
              assertThat(page.content()).hasSize(count);
              for (int index = 0; index < count; index++) {
                assertThat(page.content().get(index).auctionMarket())
                    .isEqualTo("Market " + (count - index - 1));
              }
            });
    // Two scalar Partner matches preserve this phrase across the market-name
    // separator. Review items and valid arrivals add one page-wide query each.
    assertThat(queries).isLessThanOrEqualTo(8);
  }

  @Test
  void listPositionsFollowTheUnfilteredListOrderInOneQuery() {
    var house =
        partnerRepository.save(
            new BusinessPartner("위치 경매장", PartnerType.AUCTION_HOUSE, null, null, null, null));
    // Out of date order, with two rows on each day, so neither the ID nor the date alone orders.
    for (int day : new int[] {3, 1, 2, 1, 3, 2}) {
      var date = LocalDate.of(2041, 5, day);
      var shipment = new AuctionShipment(date, house.getId(), house.getPartnerType());
      shipment.addLot(new AuctionShipmentLot("난", "Cattleya", "A", null, 10));
      shipment.addLot(new AuctionShipmentLot("난", "Cattleya", "B", null, 10));
      auctionShipmentRepository.save(shipment);
      salesSlipRepository.save(
          new SalesSlip(
              date,
              SalesType.AUCTION,
              shipment.getId(),
              house.getId(),
              "정산대기",
              SalesSlip.STATUS_AUCTION_SHIPMENT_COMPLETED,
              null,
              null));
    }
    entityManager.flush();

    var slips = salesQueryService.getSalesSlipPage(null, null, null, null, null, null, 0, 100);
    assertThat(slips.content()).hasSizeGreaterThanOrEqualTo(6);
    for (int index = 0; index < slips.content().size(); index++) {
      long expected = index;
      var id = slips.content().get(index).id();
      long queries =
          measure(
              () ->
                  assertThat(salesQueryService.getSalesSlipPosition(id).position())
                      .isEqualTo(expected));
      assertThat(queries).isEqualTo(1);
    }

    var lots =
        auctionTrackingService.getLots(
            null, null, null, null, null, null, null, null, null, null, 0, 100);
    assertThat(lots.content()).hasSizeGreaterThanOrEqualTo(12);
    for (int index = 0; index < lots.content().size(); index++) {
      long expected = index;
      var id = lots.content().get(index).id();
      long queries =
          measure(
              () ->
                  assertThat(auctionTrackingService.getLotPosition(id).position())
                      .isEqualTo(expected));
      assertThat(queries).isEqualTo(1);
    }

    assertThatThrownBy(() -> salesQueryService.getSalesSlipPosition(-1L))
        .isInstanceOf(NotFoundException.class);
    assertThatThrownBy(() -> auctionTrackingService.getLotPosition(-1L))
        .isInstanceOf(NotFoundException.class);
  }

  @Test
  void largePartnerMembershipKeepsTheCompleteResultOnH2() {
    var partner =
        partnerRepository.save(
            new BusinessPartner("대량 ID 회귀", PartnerType.WHOLESALE, null, null, null, null));
    var slip =
        salesSlipRepository.save(
            new SalesSlip(
                LocalDate.of(2041, 1, 1),
                SalesType.DIRECT,
                null,
                partner.getId(),
                "미입금",
                "작성중",
                null,
                null));
    var ids = new ArrayList<Long>();
    for (long id = -5000; id < 0; id++) ids.add(id);
    ids.add(partner.getId());
    measure(
        () -> {
          var page =
              salesSlipRepository.searchPage(
                  null,
                  null,
                  null,
                  null,
                  null,
                  "absent",
                  ids,
                  List.of(),
                  PageRequest.of(0, 1),
                  null);
          assertThat(page.getTotalElements()).isEqualTo(1);
          assertThat(page.getContent())
              .extracting(row -> row.getId())
              .containsExactly(slip.getId());
        });
  }

  @Test
  void shipmentOptionsFillTheLimitAfterSkippingUsedCandidatePages() {
    var house =
        partnerRepository.save(
            new BusinessPartner("선택지 경매장", PartnerType.AUCTION_HOUSE, null, null, null, null));
    var available = new ArrayList<Long>();
    var date = LocalDate.of(2042, 1, 1);
    for (int index = 0; index < 420; index++) {
      var shipment = new AuctionShipment(date, house.getId(), house.getPartnerType());
      shipment.addLot(new AuctionShipmentLot("난", "선택 품종", "A", null, 10));
      auctionShipmentRepository.save(shipment);
      if (index < 210) {
        available.add(shipment.getId());
      } else {
        salesSlipRepository.save(
            new SalesSlip(
                date,
                SalesType.AUCTION,
                shipment.getId(),
                house.getId(),
                "정산 대기",
                "출하 완료",
                null,
                null));
      }
    }
    long queries =
        measure(
            () -> {
              var options = salesQueryService.getAuctionShipmentOptions();
              assertThat(options)
                  .extracting(option -> option.id())
                  .containsExactlyElementsOf(available.reversed().subList(0, 200));
              assertThat(options)
                  .allSatisfy(
                      option -> {
                        assertThat(option.auctionMarket()).isEqualTo("선택지 경매장");
                        assertThat(option.lots())
                            .singleElement()
                            .satisfies(lot -> assertThat(lot.shippedQuantity()).isEqualTo(10));
                      });
            });
    assertThat(queries).isEqualTo(8);
  }

  private OrchidGroup createOrchidGroup(int houseNumber, String varietyName, int quantity) {
    House house = new House(houseNumber, houseNumber + "동");
    PhysicalBed bed = new PhysicalBed(1, 1);
    BedZone zone = new BedZone("좌", BedZoneSide.LEFT, 1);
    bed.addBedZone(zone);
    house.addPhysicalBed(bed);
    houseRepository.save(house);
    return orchidGroupRepository.save(
        new OrchidGroup(
            zone, "속", varietyName, quantity, "3치", 1, "정상", 1, BigDecimal.ZERO, BigDecimal.TEN));
  }

  private long measure(Runnable action) {
    entityManager.flush();
    entityManager.clear();
    Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    statistics.clear();
    action.run();
    return statistics.getPrepareStatementCount();
  }
}
