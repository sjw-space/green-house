package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionLotSourceService;
import com.greenhouse.backend.sales.auction.application.AuctionLotSourceService.AuctionLineSource;
import com.greenhouse.backend.sales.auction.application.AuctionLotSourceService.AuctionSheet;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingWorkspaceService;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingWorkspaceService.BatchDirection;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingWorkspaceService.MatchingResult;
import com.greenhouse.backend.sales.auction.application.AuctionRoundFailureInferenceService;
import com.greenhouse.backend.sales.auction.application.AuctionRoundFailureInferenceService.Round;
import com.greenhouse.backend.sales.auction.application.AuctionSheetPosition;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionImportService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CollectedAuctionAllocation;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.ConfirmCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.AddCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.ExcludeCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource.Document;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** The slip and result sheets a lot's timeline opens. */
@Tag("work-e2e")
class AuctionLotSourcesPostgresE2ETest extends WorkE2ETestBase {
  private static final LocalDate SHIPPED = LocalDate.of(2026, 6, 20);
  private static final LocalDate FIRST = SHIPPED.plusDays(1);
  private static final LocalDate SECOND = SHIPPED.plusDays(4);

  @Autowired AuctionLotSourceService sources;
  @Autowired AuctionMatchingWorkspaceService workspace;
  @Autowired CollectedAuctionImportService imports;
  @Autowired CollectedAuctionReviewService review;
  @Autowired CollectedAuctionRowService rows;
  @Autowired CollectedAuctionResultRepository results;
  @Autowired AuctionRoundFailureInferenceService roundFailures;
  @Autowired AuctionShipmentRepository shipments;
  @Autowired SalesSlipRepository slips;
  @Autowired VarietyRepository varieties;
  @Autowired BusinessPartnerRepository partners;
  @Autowired JdbcTemplate jdbc;
  @Autowired PostgresE2eReset reset;
  @MockitoBean FaxAuctionResultSource source;
  private long house;
  private long otherHouse;

  @BeforeEach
  void clearFixture() {
    reset.reset();
    when(source.configured()).thenReturn(true);
    house = house("시험경매장", "05001112222");
    otherHouse = house("다른경매장", "05003334444");
  }

  @Test
  void aSoldRoundOpensTheSheetAndPageItsResultsArePrintedOn() throws Exception {
    long lot = lot(true);
    read("sheet", "05001112222", FIRST, row(1, 1, "10-1"), row(2, 1, "10-2"), row(2, 2, "10-3"));
    long second = link("10-3", FIRST, lot);
    long first = link("10-2", FIRST, lot);
    long typed =
        rows.add(
                new AddCollectedAuctionResult(
                    house, FIRST, "10-4", "미니퍼플", "2송이", 5, 1000, "판독에서 빠짐"),
                "operator")
            .id();
    confirm(typed, lot, 5);

    var found = sources.sources(lot);

    assertThat(found.slipId()).isEqualTo(slips.findAll().getFirst().getId());
    assertThat(found.auctionHouseId()).isEqualTo(house);
    assertThat(found.attempts()).hasSize(1);
    var attempt = found.attempts().getFirst();
    assertThat(attempt.sheets()).containsExactly(new AuctionSheet("sheet", first, 2));
    assertThat(attempt.lines())
        .extracting(
            AuctionLineSource::resultId,
            AuctionLineSource::auctionNumber,
            AuctionLineSource::position)
        .containsExactlyInAnyOrder(
            tuple(first, "10-2", new AuctionSheetPosition("sheet", 2, 1)),
            tuple(second, "10-3", new AuctionSheetPosition("sheet", 2, 2)),
            tuple(typed, "10-4", null));
    assertThat(attempt.lines())
        .extracting(AuctionLineSource::lineId)
        .containsExactlyInAnyOrderElementsOf(
            jdbc.queryForList("SELECT id FROM auction_result_lines", Long.class));
  }

  @Test
  void aRoundWithoutItsOwnResultOpensTheSheetOfThatDayAndHouse() throws Exception {
    long lot = lot(false);
    read("day", "05001112222", SECOND, row(1, 1, "20-1"));
    read("other-house", "05003334444", SECOND, row(1, 1, "30-1"));
    read("excluded", "05001112222", SECOND, row(1, 1, "40-1"));
    rows.exclude(
        id("40-1", SECOND, house), new ExcludeCollectedAuctionResult(null, "두 번 읽음"), "op");
    assertThat(roundFailures.infer(new Round(house, FIRST, SHIPPED))).isOne();
    assertThat(roundFailures.infer(new Round(house, SECOND, SHIPPED))).isOne();

    var found = sources.sources(lot);

    assertThat(found.slipId()).isNull();
    assertThat(found.attempts()).hasSize(2);
    assertThat(found.attempts().getFirst().sheets()).isEmpty();
    assertThat(found.attempts().getLast().sheets())
        .containsExactly(new AuctionSheet("day", id("20-1", SECOND, house), 1));
    assertThat(found.attempts().getLast().lines()).isEmpty();
  }

  @Test
  void withoutTheFaxSourceOnlyTheAuctionNumbersRemain() throws Exception {
    long lot = lot(true);
    read("sheet", "05001112222", FIRST, row(1, 1, "10-1"));
    link("10-1", FIRST, lot);
    when(source.configured()).thenReturn(false);

    var attempt = sources.sources(lot).attempts().getFirst();

    assertThat(attempt.sheets()).isEmpty();
    assertThat(attempt.lines())
        .extracting(AuctionLineSource::auctionNumber)
        .containsExactly("10-1");
  }

  @Test
  void anUnknownLotIsNotFound() {
    assertThatThrownBy(() -> sources.sources(9_999)).isInstanceOf(NotFoundException.class);
  }

  @Test
  void matchingResultsTellWhereTheyArePrinted() throws Exception {
    read("sheet", "05001112222", FIRST, row(1, 1, "10-1"), row(2, 3, "10-2"));
    rows.add(
        new AddCollectedAuctionResult(house, FIRST, "10-3", "미니퍼플", "2송이", 5, 1000, "판독에서 빠짐"),
        "operator");

    var batch = workspace.auctionBatch(house, FIRST + "/", BatchDirection.INITIAL);

    assertThat(batch.auctionGroups().getFirst().results())
        .extracting(MatchingResult::auctionNumber, MatchingResult::sheet)
        .containsExactlyInAnyOrder(
            tuple("10-1", new AuctionSheetPosition("sheet", 1, 1)),
            tuple("10-2", new AuctionSheetPosition("sheet", 2, 3)),
            tuple("10-3", null));
  }

  private long house(String name, String sender) {
    long id =
        partners
            .saveAndFlush(
                new BusinessPartner(name, PartnerType.AUCTION_HOUSE, null, null, null, null))
            .getId();
    jdbc.update(
        "INSERT INTO auction_house_fax_senders (sender_number, auction_house_id) VALUES (?, ?)",
        sender,
        id);
    return id;
  }

  private long lot(boolean withSlip) {
    var shipment = new AuctionShipment(SHIPPED, house, PartnerType.AUCTION_HOUSE);
    var lot = new AuctionShipmentLot("카틀레야", "미니퍼플", "2송이", null, 60);
    shipment.addLot(lot);
    shipments.saveAndFlush(shipment);
    if (!withSlip) return lot.getId();
    var slip =
        new SalesSlip(
            SHIPPED,
            SalesType.AUCTION,
            shipment.getId(),
            house,
            "정산 대기",
            SalesSlip.STATUS_AUCTION_SHIPMENT_COMPLETED,
            null,
            null);
    var variety =
        varieties.saveAndFlush(
            new Variety("SOURCES", "카틀레야", "미니퍼플", null, "3치", true, null, null));
    var item = new SalesSlipItem(lot.getId(), "미니퍼플", "카틀레야", "2송이", 60, 0, null);
    item.assignVariety(variety.getId());
    slip.addItem(item);
    slips.saveAndFlush(slip);
    return lot.getId();
  }

  private long link(String number, LocalDate date, long lot) {
    long id = id(number, date, house);
    confirm(id, lot, 5);
    return id;
  }

  private void confirm(long id, long lot, int quantity) {
    var detail = review.detail(id);
    review.confirm(
        id,
        new ConfirmCollectedAuctionResult(
            detail.observationId(),
            detail.correctionId(),
            List.of(new CollectedAuctionAllocation(lot, quantity))),
        "operator");
  }

  private long id(String number, LocalDate date, long auctionHouse) {
    return results.rows(date, auctionHouse, number, null, 0, 5).getFirst().id();
  }

  private static String row(int page, int row, String number) {
    return """
        {"page":%d,"row":%d,"auctionNumber":"%s","itemName":"미니퍼플","grade":"2송이",
         "quantity":5,"unitPrice":1000,"saleAmount":5000}
        """
        .formatted(page, row, number);
  }

  private void read(String id, String sender, LocalDate date, String... lines) throws Exception {
    var payload =
        "{\"schemaVersion\":2,\"auctionDate\":\"%s\",\"senderFaxNumber\":\"%s\",\"rows\":[%s]}"
            .formatted(date, sender, String.join(",", lines));
    assertThat(
            imports.store(
                new Document(
                    id,
                    id + "/fax.tif",
                    1,
                    Instant.parse("2026-06-25T01:00:00Z"),
                    new ObjectMapper().readTree(payload))))
        .isPresent();
  }
}
