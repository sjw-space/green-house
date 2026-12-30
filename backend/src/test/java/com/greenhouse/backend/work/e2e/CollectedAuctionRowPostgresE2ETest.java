package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingWorkspaceService;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingWorkspaceService.BatchDirection;
import com.greenhouse.backend.sales.auction.application.AuctionProceedsService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionAutoMatchService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionImportService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CollectedAuctionAllocation;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CollectedAuctionResultDetail;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.ConfirmCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CorrectCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.AddCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.ExcludeCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.ExistingAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.PreviewAddedAuctionResult;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource.Document;
import com.greenhouse.backend.sales.auction.domain.AuctionResultReleaseBlocker;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Current;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Group;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

/** Adding a collected result row by hand and excluding a wrong one (V73). */
@Tag("work-e2e")
class CollectedAuctionRowPostgresE2ETest extends WorkE2ETestBase {
  private static final LocalDate AUCTION = LocalDate.of(2026, 6, 21);
  private static final String SENDER = "05001112222";
  private static final Instant READ_AT = Instant.parse("2026-06-22T01:00:00Z");
  @Autowired CollectedAuctionRowService rows;
  @Autowired CollectedAuctionImportService imports;
  @Autowired CollectedAuctionReviewService review;
  @Autowired CollectedAuctionAutoMatchService autoMatch;
  @Autowired AuctionMatchingWorkspaceService workspace;
  @Autowired CollectedAuctionResultRepository results;
  @Autowired AuctionProceedsService proceeds;
  @Autowired AuctionShipmentRepository shipments;
  @Autowired AuctionShipmentLotRepository lots;
  @Autowired SalesSlipRepository slips;
  @Autowired VarietyRepository varieties;
  @Autowired BusinessPartnerRepository partners;
  @Autowired JdbcTemplate jdbc;
  @Autowired PostgresE2eReset reset;
  private long house;

  @BeforeEach
  void clearFixture() {
    reset.reset();
    house =
        partners
            .saveAndFlush(
                new BusinessPartner("시험경매장", PartnerType.AUCTION_HOUSE, null, null, null, null))
            .getId();
    jdbc.update(
        "INSERT INTO auction_house_fax_senders (sender_number, auction_house_id) VALUES (?, ?)",
        SENDER,
        house);
    jdbc.update(
        """
        UPDATE auction_matching_rules SET rules = jsonb_set(rules, '{houseRules}',
            (rules -> 'houseRules') || jsonb_build_array(CAST(? AS jsonb)))
         WHERE version = (SELECT max(version) FROM auction_matching_rules)
        """,
        """
        {"auctionHouseId":%d,"form":"EUMSEONG","inheritMemo":true,"readMemoVariety":true,
         "groupByNumberPrefix":true,"gradeOrder":["GRADE","MEMO"],"relativeGrades":["특","특상"]}
        """
            .formatted(house));
  }

  @Test
  void anAddedRowJoinsTheDayAndIsMatchedLikeAReadOne() throws Exception {
    read("doc", 1, line("10-1", 30, 1000));
    var preview =
        rows.previewAddition(new PreviewAddedAuctionResult(house, AUCTION, "10-2", 20, 6000));
    assertThat(preview.saleAmount()).isEqualTo(120_000);
    assertThat(preview.groupTotalBefore()).isEqualTo(30_000);
    assertThat(preview.groupTotalAfter()).isEqualTo(150_000);
    assertThat(preview.existing()).isNull();
    assertThat(day()).hasSize(1);

    var added = add(" 10 -2", 20, 6000);
    assertThat(added.status()).isEqualTo("MATCH_PENDING");
    assertThat(added.values().auctionNumber()).isEqualTo("10-2");
    assertThat(added.addition().reason()).isEqualTo("판독에서 빠짐");
    assertThat(added.addition().changedBy()).isEqualTo("operator");
    assertThat(group().totalSaleAmount()).isEqualTo(150_000);
    assertThat(group().resultCount()).isEqualTo(2);
    assertThat(day()).extracting(Current::added).containsExactly(false, true);

    long lot = lot(20);
    assertThat(autoMatch.autoMatch("operator", null).confirmedCount()).isOne();
    assertThat(review.detail(added.id()).allocations())
        .containsExactly(new CollectedAuctionAllocation(lot, 20));
  }

  @Test
  void aNumberTheDayAlreadyHasIsNotAddedAgain() throws Exception {
    read("doc", 1, line("10-1", 30, 1000));
    long read = only("10-1").id();
    assertThat(
            rows.previewAddition(new PreviewAddedAuctionResult(house, AUCTION, "10 -1", 1, 1))
                .existing())
        .isEqualTo(new ExistingAuctionResult(read, false));
    assertNumberExists(() -> add("10-1 ", 5, 1000));

    exclude(read);
    assertNumberExists(() -> add("10-1", 5, 1000));
    assertThat(
            rows.previewAddition(new PreviewAddedAuctionResult(house, AUCTION, "10-1", 1, 1))
                .existing()
                .excluded())
        .isTrue();
    assertThat(day()).hasSize(1);
  }

  @Test
  void rowsAreAddedOnlyToADayWithResults() {
    assertThatThrownBy(() -> add("10-1", 5, 1000)).isInstanceOf(NotFoundException.class);
  }

  @Test
  void aLaterReadingWithTheSameValuesLeavesTheAddedRowAsItIs() throws Exception {
    read("doc", 1, line("10-1", 30, 1000));
    long id = add("10-2", 20, 6000).id();
    link(id, lot(20), 20);

    // The same sheet read again, then the same sheet faxed again with a printed market.
    read("doc", 2, line("10-1", 30, 1000), line("10-2", 20, 6000));
    imports.store(document("other", 1, "\"market\":\"시험\",", READ_AT, line("10-2", 20, 6000)));

    assertThat(only("10-2").id()).isEqualTo(id);
    assertThat(only("10-2").entered()).isTrue();
    assertThat(review.detail(id).status()).isEqualTo("CONFIRMED");
    assertThat(group().totalSaleAmount()).isEqualTo(150_000);
    assertThat(origins(id)).containsExactly("ENTERED", "SUPPORTING", "SUPPORTING");
  }

  @Test
  void aLaterReadingWithOtherValuesIsReviewedOnTheSameRow() throws Exception {
    read("doc", 1, line("10-1", 30, 1000));
    long unlinked = add("10-2", 20, 6000).id();
    long linked = add("10-3", 10, 1000).id();
    link(linked, lot(10), 10);

    // Read before the rows were added, but stored later: a fax held back until its sender is known.
    imports.store(
        document(
            "held",
            1,
            "\"market\":\"시험\",",
            Instant.parse("2020-01-01T00:00:00Z"),
            line("10-2", 21, 6000),
            line("10-3", 9, 1000)));

    assertThat(day()).hasSize(3);
    assertThat(only("10-2").id()).isEqualTo(unlinked);
    assertThat(only("10-2").added()).isTrue();
    assertThat(review.detail(unlinked).status()).isEqualTo("REVIEW_REQUIRED");
    assertThat(review.detail(unlinked).values().quantity()).isEqualTo(21);
    assertThat(review.detail(linked).status()).isEqualTo("CORRECTION_REQUIRED");

    // A person settles it; reading what was settled does not bring it back.
    correct(unlinked, 20, 6000);
    link(unlinked, lot(20), 20);
    imports.store(document("again", 1, "", Instant.now(), line("10-2", 20, 6000)));
    assertThat(review.detail(unlinked).status()).isEqualTo("CONFIRMED");
  }

  @Test
  void aNumberReadLaterInAnUnreadableRowGoesToTheAddedRow() throws Exception {
    read("doc", 1, line("10-1", 30, 1000), line(null, 20, 6000));
    long unreadable = results.rows(AUCTION, house, null, "REVIEW_REQUIRED", 0, 5).getFirst().id();
    long added = add("10-2", 20, 6000).id();
    exclude(unreadable);

    read("doc", 2, line("10-1", 30, 1000), line("10-2", 20, 6000));

    assertThat(only("10-2").id()).isEqualTo(added);
    assertThat(review.detail(added).status()).isEqualTo("MATCH_PENDING");
    assertThat(group().resultCount()).isEqualTo(2);
    assertThat(group().excludedCount()).isOne();
    assertThat(group().totalSaleAmount()).isEqualTo(150_000);
  }

  @Test
  void anExcludedRowLeavesTheTotalsAndTheMatchingUntilItIsRestored() throws Exception {
    read("doc", 1, line("10-1", 30, 1000), line("10-2", 20, 6000));
    long id = only("10-2").id();
    long lot = lot(20);
    var preview = rows.previewExclusion(id);
    assertThat(preview.groupTotalBefore()).isEqualTo(150_000);
    assertThat(preview.groupTotalAfter()).isEqualTo(30_000);
    assertThat(preview.connection()).isNull();
    assertThat(review.detail(id).excludable()).isTrue();

    var excluded = exclude(id);
    assertThat(excluded.status()).isEqualTo("EXCLUDED");
    assertThat(excluded.exclusion().reason()).isEqualTo("두 번 읽음");
    assertThat(excluded.correctable()).isFalse();
    assertThat(excluded.confirmable()).isFalse();
    assertThat(excluded.excludable()).isFalse();
    assertThat(group().totalSaleAmount()).isEqualTo(30_000);
    assertThat(group().resultCount()).isOne();
    assertThat(group().excludedCount()).isOne();
    assertThat(day()).hasSize(2);
    assertThat(autoMatch.preview().proposedCount()).isZero();
    assertThat(autoMatch.preview().pendingCount()).isOne();
    assertThat(workspaceNumbers()).containsExactly("10-1");

    // Nothing links or changes it, and reading it again does not bring it back.
    assertStale(() -> link(id, lot, 20));
    assertStale(() -> correct(id, 5, 1000));
    assertStale(() -> exclude(id));
    assertStale(() -> rows.previewExclusion(id));
    assertThatThrownBy(
            () ->
                jdbc.update(
                    """
                    UPDATE auction_collected_results SET confirmed_observation_id = ?,
                        confirmed_at = now(), confirmation = '{}' WHERE id = ?
                    """,
                    excluded.observationId(),
                    id))
        .isInstanceOf(DataIntegrityViolationException.class);
    read("doc", 2, line("10-1", 30, 1000), line("10-2", 25, 6000));
    assertThat(only("10-2").status()).isEqualTo("EXCLUDED");
    read("doc", 3, line("10-1", 30, 1000), line("10-2", 20, 6000));

    var restored = rows.restore(id, "other");
    assertThat(restored.exclusion()).isNull();
    assertThat(restored.status()).isEqualTo("REVIEW_REQUIRED");
    assertThat(group().totalSaleAmount()).isEqualTo(150_000);
    assertThat(workspaceNumbers()).containsExactly("10-1", "10-2");
    assertStale(() -> rows.restore(id, "other"));
    exclude(id);
    assertThat(
            jdbc.queryForList(
                """
                SELECT restored_by FROM auction_collected_exclusions WHERE result_id = ? ORDER BY id
                """,
                String.class,
                id))
        .containsExactly("other", null);
  }

  @Test
  void aDayWhoseRowsAreAllExcludedIsNoAuctionDayButStaysListed() throws Exception {
    read("doc", 1, line("10-1", 30, 1000));
    exclude(only("10-1").id());
    assertThat(results.resultDays(List.of(house), AUCTION, AUCTION)).isEmpty();
    assertThat(group().resultCount()).isZero();
    assertThat(
            results
                .groups(null, null, house, null, false, 0, 10)
                .items()
                .getFirst()
                .excludedCount())
        .isOne();
  }

  @Test
  void excludingALinkedRowReleasesItInTheSameStep() throws Exception {
    read("doc", 1, line("10-1", 30, 1000));
    long id = only("10-1").id();
    long lot = lot(40);
    link(id, lot, 30);
    long revision = review.detail(id).connection().revision();

    var preview = rows.previewExclusion(id);
    assertThat(preview.connection().revision()).isEqualTo(revision);
    assertThat(preview.connection().lots().getFirst().waitingAfter()).isEqualTo(40);
    assertStale(() -> rows.exclude(id, new ExcludeCollectedAuctionResult(null, "사유"), "a"));
    assertStale(() -> rows.exclude(id, new ExcludeCollectedAuctionResult(revision - 1, "사유"), "a"));

    long line =
        jdbc.queryForObject(
            "SELECT line_id FROM auction_collected_allocations WHERE result_id = ?",
            Long.class,
            id);
    long proceedsId = proceeds.record(house, "자료", 30_000L, 25_000L, List.of(line));
    assertThat(rows.previewExclusion(id).connection().blockers().getFirst().reason())
        .isEqualTo(AuctionResultReleaseBlocker.PROCEEDS_LINKED);
    assertThatThrownBy(() -> exclude(id))
        .isInstanceOfSatisfying(
            ConflictException.class,
            error -> assertThat(error.getCode()).isEqualTo("COLLECTED_RESULT_RELEASE_BLOCKED"));
    assertThat(review.detail(id).status()).isEqualTo("CONFIRMED");
    jdbc.update("DELETE FROM auction_proceeds_results WHERE auction_proceeds_id = ?", proceedsId);

    var excluded = exclude(id);
    assertThat(excluded.connection()).isNull();
    assertThat(excluded.exclusion()).isNotNull();
    assertThat(lots.findById(lot).orElseThrow().getWaitingQuantity()).isEqualTo(40);
    assertThat(
            jdbc.queryForObject(
                "SELECT reason FROM auction_collected_unlinks WHERE result_id = ?",
                String.class,
                id))
        .isEqualTo("두 번 읽음");

    // Restoring does not link it again; as after any release, a person does.
    var restored = rows.restore(id, "operator");
    assertThat(restored.status()).isEqualTo("MATCH_PENDING");
    assertThat(restored.autoMatchExclusion()).isNotNull();
    link(id, lot, 30);
    assertThat(review.detail(id).status()).isEqualTo("CONFIRMED");
  }

  @Test
  void aRowAddedWhileItsNumberIsReadStaysOneRow() throws Exception {
    read("doc", 1, line("1-1", 30, 1000));
    for (int round = 0; round < 5; round++) {
      String number = "20-" + round;
      var sheet = document("sheet" + round, 1, "", READ_AT, line(number, 20, 6000));
      together(() -> add(number, 20, 6000), () -> imports.store(sheet));
      assertThat(results.rows(AUCTION, house, number, null, 0, 5)).hasSize(1);
      String twice = "30-" + round;
      assertThat(together(() -> add(twice, 20, 6000), () -> add(twice, 21, 6000))).isOne();
    }
  }

  private CollectedAuctionResultDetail add(String number, int quantity, int unitPrice) {
    return rows.add(
        new AddCollectedAuctionResult(
            house, AUCTION, number, "미니퍼플", "2송이", quantity, unitPrice, "판독에서 빠짐"),
        "operator");
  }

  private CollectedAuctionResultDetail exclude(long id) {
    var connection = review.detail(id).connection();
    return rows.exclude(
        id,
        new ExcludeCollectedAuctionResult(
            connection == null ? null : connection.revision(), "두 번 읽음"),
        "operator");
  }

  private Object link(long id, long lot, int quantity) {
    var detail = review.detail(id);
    return review.confirm(
        id,
        new ConfirmCollectedAuctionResult(
            detail.observationId(),
            detail.correctionId(),
            List.of(new CollectedAuctionAllocation(lot, quantity))),
        "operator");
  }

  private Object correct(long id, int quantity, int unitPrice) {
    return review.correct(
        id,
        new CorrectCollectedAuctionResult(
            review.detail(id).observationId(),
            "원본 확인",
            null,
            "미니퍼플",
            "2송이",
            null,
            quantity,
            unitPrice,
            quantity * unitPrice,
            null,
            null),
        "operator");
  }

  private Group group() {
    return results.group(AUCTION, house).orElseThrow().group();
  }

  private List<Current> day() {
    return results.rows(AUCTION, house, null, null, 0, 50);
  }

  private Current only(String number) {
    var found = results.rows(AUCTION, house, number, null, 0, 5);
    assertThat(found).hasSize(1);
    return found.getFirst();
  }

  private List<String> workspaceNumbers() {
    return workspace
        .auctionBatch(house, AUCTION.toString(), BatchDirection.INITIAL)
        .auctionGroups()
        .stream()
        .flatMap(group -> group.results().stream())
        .map(AuctionMatchingWorkspaceService.MatchingResult::auctionNumber)
        .toList();
  }

  private List<String> origins(long id) {
    return jdbc.queryForList(
        "SELECT origin FROM auction_collected_observations WHERE result_id = ? ORDER BY id",
        String.class,
        id);
  }

  private long lot(int quantity) {
    var shipment = new AuctionShipment(AUCTION.minusDays(1), house, PartnerType.AUCTION_HOUSE);
    var lot = new AuctionShipmentLot("카틀레야", "미니퍼플", "2송이", null, quantity);
    shipment.addLot(lot);
    shipments.saveAndFlush(shipment);
    var slip =
        new SalesSlip(
            shipment.getShipmentDate(),
            SalesType.AUCTION,
            shipment.getId(),
            house,
            "정산 대기",
            SalesSlip.STATUS_AUCTION_SHIPMENT_COMPLETED,
            null,
            null);
    var variety =
        varieties
            .findByGenusAndName("카틀레야", "미니퍼플")
            .orElseGet(
                () ->
                    varieties.saveAndFlush(
                        new Variety("ROWS", "카틀레야", "미니퍼플", null, "3치", true, null, null)));
    var item = new SalesSlipItem(lot.getId(), "미니퍼플", "카틀레야", "2송이", quantity, 0, null);
    item.assignVariety(variety.getId());
    slip.addItem(item);
    slips.saveAndFlush(slip);
    return lot.getId();
  }

  private static String line(String number, int quantity, int unitPrice) {
    return """
        "auctionNumber":%s,"itemName":"미니퍼플","grade":"2송이","quantity":%d,"unitPrice":%d,"saleAmount":%d
        """
        .formatted(
            number == null ? "null" : '"' + number + '"',
            quantity,
            unitPrice,
            quantity * unitPrice);
  }

  private void read(String document, int version, String... lines) throws Exception {
    assertThat(imports.store(document(document, version, "", READ_AT.plusSeconds(version), lines)))
        .isPresent();
  }

  private static Document document(
      String id, int version, String fields, Instant at, String... lines) throws Exception {
    var numbered = new ArrayList<String>();
    for (var line : lines)
      numbered.add("{\"page\":1,\"row\":%d,%s}".formatted(numbered.size() + 1, line));
    return new Document(
        id,
        id + "/fax.tif",
        version,
        at,
        new ObjectMapper()
            .readTree(
                "{\"schemaVersion\":2,\"auctionDate\":\"%s\",\"senderFaxNumber\":\"%s\",%s\"rows\":[%s]}"
                    .formatted(AUCTION, SENDER, fields, String.join(",", numbered))));
  }

  private static void assertNumberExists(Callable<?> action) {
    assertConflict(action, "COLLECTED_RESULT_NUMBER_EXISTS");
  }

  private static void assertStale(Callable<?> action) {
    assertConflict(action, "COLLECTED_RESULT_CHANGED");
  }

  private static void assertConflict(Callable<?> action, String code) {
    assertThatThrownBy(action::call)
        .isInstanceOfSatisfying(
            ConflictException.class, error -> assertThat(error.getCode()).isEqualTo(code));
  }

  /** Runs both at once and returns how many succeeded; the rest must be conflicts. */
  private static int together(Callable<Object> first, Callable<Object> second) throws Exception {
    var start = new CountDownLatch(1);
    try (var pool = Executors.newFixedThreadPool(2)) {
      var running = new ArrayList<Future<Boolean>>();
      for (var task : List.of(first, second))
        running.add(
            pool.submit(
                () -> {
                  start.await();
                  try {
                    task.call();
                    return true;
                  } catch (ConflictException conflict) {
                    return false;
                  }
                }));
      start.countDown();
      int succeeded = 0;
      for (var task : running) if (task.get(15, TimeUnit.SECONDS)) succeeded++;
      return succeeded;
    }
  }
}
