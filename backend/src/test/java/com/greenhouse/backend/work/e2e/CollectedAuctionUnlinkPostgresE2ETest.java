package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionProceedsService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionAutoMatchService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionConnectionService.DocumentAmountChange;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionConnectionService.LotQuantityChange;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionConnectionService.RelinkIssue;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionImportService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CollectedAuctionAllocation;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.ConfirmCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CorrectCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.PreviewCollectedAuctionCorrection;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.UnlinkCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource.Document;
import com.greenhouse.backend.sales.auction.domain.AuctionResultReleaseBlocker;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.document.application.SalesQueryService;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import jakarta.validation.Validator;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.assertj.core.groups.Tuple;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;

/** Releasing the link of a collected result, and correcting a linked one (V71). */
@Tag("work-e2e")
class CollectedAuctionUnlinkPostgresE2ETest extends WorkE2ETestBase {
  private static final LocalDate AUCTION = LocalDate.of(2026, 6, 21);
  private static final LocalDate SHIPMENT = AUCTION.minusDays(1);
  private static final String SENDER = "05001112222";
  @Autowired CollectedAuctionImportService imports;
  @Autowired CollectedAuctionReviewService review;
  @Autowired CollectedAuctionAutoMatchService autoMatch;
  @Autowired CollectedAuctionResultRepository results;
  @Autowired AuctionProceedsService proceeds;
  @Autowired AuctionShipmentRepository shipments;
  @Autowired AuctionShipmentLotRepository lots;
  @Autowired SalesSlipRepository slips;
  @Autowired SalesQueryService sales;
  @Autowired BusinessPartnerRepository partners;
  @Autowired VarietyRepository varieties;
  @Autowired JdbcTemplate jdbc;
  @Autowired PostgresE2eReset reset;
  @Autowired Validator validator;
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
  void releasingOneOfTwoSameDayResultsRestoresWhatTheLotHadBeforeIt() throws Exception {
    var shipped = slip(100);
    long kept = result(AUCTION, "10-1", 60, 1000);
    long wrong = result(AUCTION, "10-2", 32, 1000);
    link(kept, shipped.lot(), 60);
    var before = state(shipped);
    link(wrong, shipped.lot(), 32);
    assertThat(state(shipped)).isEqualTo(new State(92, 8, 92_000, "60,32"));

    var preview = review.previewUnlink(wrong);
    assertThat(preview.lots())
        .singleElement()
        .satisfies(
            lot -> {
              assertThat(lot.soldBefore()).isEqualTo(92);
              assertThat(lot.soldAfter()).isEqualTo(60);
              assertThat(lot.waitingAfter()).isEqualTo(40);
            });
    assertThat(preview.documents())
        .containsExactly(new DocumentAmountChange(shipped.slip(), 92_000, 60_000));
    // Previewing changes nothing.
    assertThat(state(shipped)).isEqualTo(new State(92, 8, 92_000, "60,32"));

    var connection = review.detail(wrong).connection();
    assertThat(connection.lots())
        .singleElement()
        .satisfies(lot -> assertThat(lot.documentId()).isEqualTo(shipped.slip()));
    assertThat(validator.validate(new UnlinkCollectedAuctionResult(connection.revision(), " ")))
        .hasSize(1);
    var released =
        review.unlink(
            wrong, new UnlinkCollectedAuctionResult(connection.revision(), "잘못 연결"), "operator");

    assertThat(released.status()).isEqualTo("MATCH_PENDING");
    assertThat(released.connection()).isNull();
    assertThat(released.autoMatchExclusion().reason()).isEqualTo("잘못 연결");
    assertThat(state(shipped)).isEqualTo(before);
    assertThat(review.detail(kept).status()).isEqualTo("CONFIRMED");
    var record =
        jdbc.queryForMap(
            """
            SELECT reason, for_correction, confirmed_by, confirmation -> 'values' ->> 'quantity' AS quantity,
                   released -> 'lines' -> 0 ->> 'amount' AS amount,
                   released -> 'lots' -> 0 ->> 'soldAfter' AS sold,
                   released -> 'documents' -> 0 ->> 'after' AS document
              FROM auction_collected_unlinks WHERE result_id = ?
            """,
            wrong);
    assertThat(record)
        .containsEntry("reason", "잘못 연결")
        .containsEntry("for_correction", false)
        .containsEntry("confirmed_by", "operator")
        .containsEntry("quantity", "32")
        .containsEntry("amount", "32000")
        .containsEntry("sold", "60")
        .containsEntry("document", "60000");
    assertThat(
            jdbc.queryForObject(
                """
                SELECT count(*) FROM auction_lot_status_history
                 WHERE shipment_lot_id = ? AND reason = '경매 결과 연결 취소' AND memo = '잘못 연결'
                   AND previous_sold_quantity = 92 AND new_sold_quantity = 60
                """,
                Integer.class,
                shipped.lot()))
        .isOne();
  }

  @Test
  void aReleasedRowWaitsForAPersonAndLinkingItAgainLiftsTheExclusion() throws Exception {
    var shipped = slip(10);
    long id = result(AUCTION, "10-1", 10, 1000);
    assertThat(autoMatch.autoMatch("operator", null).confirmedCount()).isOne();
    var linked = state(shipped);

    unlink(id);
    assertThat(autoMatch.preview().proposedCount()).isZero();
    assertThat(autoMatch.autoMatch("operator", null).confirmedCount()).isZero();
    assertThat(autoMatch.autoMatchArrivals().confirmedCount()).isZero();
    // The recommendation stays, for the person who links it.
    var pending = review.detail(id);
    assertThat(pending.status()).isEqualTo("MATCH_PENDING");
    assertThat(pending.suggested())
        .containsExactly(new CollectedAuctionAllocation(shipped.lot(), 10));

    link(id, shipped.lot(), 10);
    assertThat(state(shipped)).isEqualTo(linked);
    assertThat(review.detail(id).autoMatchExclusion()).isNull();
    assertThat(results.get(id).autoMatchExcluded()).isFalse();
  }

  @Test
  void correctsALinkedRowAndLinksItToTheSameLotInOneStep() throws Exception {
    var shipped = slip(100);
    link(result(AUCTION, "10-1", 60, 1000), shipped.lot(), 60);
    long misread = result(AUCTION, "10-2", 32, 1000);
    link(misread, shipped.lot(), 32);

    var preview = review.previewCorrection(misread, preview(misread, 12, 1000));
    assertThat(preview.relinkIssue()).isNull();
    assertThat(preview.lots())
        .extracting(LotQuantityChange::soldAfter, LotQuantityChange::waitingAfter)
        .containsExactly(Tuple.tuple(72, 28));
    assertThat(preview.documents())
        .singleElement()
        .satisfies(document -> assertThat(document.after()).isEqualTo(72_000));

    var corrected = review.correct(misread, correction(misread, 12, 1000, true), "operator");
    assertThat(corrected.status()).isEqualTo("CONFIRMED");
    assertThat(corrected.values().quantity()).isEqualTo(12);
    assertThat(corrected.source().quantity()).isEqualTo(32);
    assertThat(corrected.allocations())
        .containsExactly(new CollectedAuctionAllocation(shipped.lot(), 12));
    assertThat(state(shipped)).isEqualTo(new State(72, 28, 72_000, "60,12"));
    assertThat(
            jdbc.queryForObject(
                "SELECT for_correction FROM auction_collected_unlinks WHERE result_id = ?",
                Boolean.class,
                misread))
        .isTrue();

    // More than the lot can take: nothing is saved, not even the correction or the release.
    var tooMany = review.previewCorrection(misread, preview(misread, 41, 1000));
    assertThat(tooMany.relinkIssue()).isEqualTo(RelinkIssue.QUANTITY_EXCEEDED);
    assertThatThrownBy(
            () -> review.correct(misread, correction(misread, 41, 1000, true), "operator"))
        .isInstanceOfSatisfying(
            ConflictException.class,
            error -> assertThat(error.getCode()).isEqualTo("COLLECTED_RESULT_RELINK_BLOCKED"));
    assertThat(review.detail(misread).values().quantity()).isEqualTo(12);
    assertThat(state(shipped)).isEqualTo(new State(72, 28, 72_000, "60,12"));

    // Without linking again the corrected row waits, out of automatic matching.
    var waiting = review.correct(misread, correction(misread, 41, 1000, false), "operator");
    assertThat(waiting.connection()).isNull();
    assertThat(waiting.autoMatchExclusion()).isNotNull();
    assertThat(waiting.values().quantity()).isEqualTo(41);
    assertThat(state(shipped)).isEqualTo(new State(60, 40, 60_000, "60"));
  }

  @Test
  void releasesEveryLotOfASplitLinkAndRelinksItOnlyWithTheSameQuantity() throws Exception {
    var left = slip(10);
    var right = slip(5);
    long id = result(AUCTION, "10-1", 15, 1000);
    confirm(
        id,
        new CollectedAuctionAllocation(left.lot(), 10),
        new CollectedAuctionAllocation(right.lot(), 5));

    assertThat(review.previewCorrection(id, preview(id, 14, 1000)).relinkIssue())
        .isEqualTo(RelinkIssue.SPLIT_QUANTITY_CHANGED);
    assertThatThrownBy(() -> review.correct(id, correction(id, 14, 1000, true), "operator"))
        .isInstanceOf(ConflictException.class);
    assertThat(state(left)).isEqualTo(new State(10, 0, 10_000, "10"));

    review.correct(id, correction(id, 15, 2000, true), "operator");
    assertThat(state(left)).isEqualTo(new State(10, 0, 20_000, "10"));
    assertThat(state(right)).isEqualTo(new State(5, 0, 10_000, "5"));

    unlink(id);
    assertThat(state(left)).isEqualTo(new State(0, 10, 0, ""));
    assertThat(state(right)).isEqualTo(new State(0, 5, 0, ""));
  }

  @Test
  void correctsAFailureThatLaterResultsAlreadyFollowed() throws Exception {
    var shipped = slip(40);
    long failed = result(AUCTION, "10-1", 40, 0);
    link(failed, shipped.lot(), 40);
    link(result(AUCTION.plusDays(2), "11-1", 25, 1000), shipped.lot(), 25);

    review.correct(failed, correction(failed, 30, 0, true), "operator");
    assertThat(state(shipped)).isEqualTo(new State(25, 15, 25_000, "30,25"));
    assertThat(rounds(shipped.lot())).containsExactly(1, 2);

    unlink(failed);
    assertThat(state(shipped)).isEqualTo(new State(25, 15, 25_000, "25"));
    assertThat(rounds(shipped.lot())).containsExactly(1);
  }

  @Test
  void tellsWhyALinkCannotBeReleased() throws Exception {
    var shipped = slip(10);
    long id = result(AUCTION, "10-1", 6, 1000);
    link(id, shipped.lot(), 6);
    long line = line(id);

    jdbc.update(
        "UPDATE auction_shipment_lots SET follow_up_method = 'FARM_RETURN' WHERE id = ?",
        shipped.lot());
    assertBlocked(id, AuctionResultReleaseBlocker.FARM_RETURN_DECIDED);
    jdbc.update(
        "UPDATE auction_shipment_lots SET follow_up_method = NULL WHERE id = ?", shipped.lot());

    long proceedsId = proceeds.record(house, "자료", 6000L, 5000L, List.of(line));
    assertBlocked(id, AuctionResultReleaseBlocker.PROCEEDS_LINKED);
    assertThat(review.previewUnlink(id).blockers().getFirst().proceedsId()).isEqualTo(proceedsId);
    assertThatThrownBy(() -> review.correct(id, correction(id, 5, 1000, true), "operator"))
        .isInstanceOf(ConflictException.class);
    assertThat(state(shipped)).isEqualTo(new State(6, 4, 6_000, "6"));
    assertThat(count("auction_collected_unlinks")).isZero();
    assertThat(count("auction_collected_corrections")).isZero();
  }

  @Test
  void rejectsAScreenThatShowsAnOlderLink() throws Exception {
    var shipped = slip(10);
    long id = result(AUCTION, "10-1", 6, 1000);
    link(id, shipped.lot(), 6);
    long seen = review.detail(id).connection().revision();
    var stale = correction(id, 5, 1000, true);
    unlink(id);
    link(id, shipped.lot(), 6);

    assertStale(() -> review.unlink(id, new UnlinkCollectedAuctionResult(seen, "사유"), "other"));
    assertStale(() -> review.correct(id, stale, "other"));
    unlink(id);
    // Released in the meantime: neither the old link nor an unlinked correction applies to it.
    assertStale(() -> review.unlink(id, new UnlinkCollectedAuctionResult(seen, "사유"), "other"));
    assertStale(() -> review.correct(id, stale, "other"));
    assertStale(() -> review.previewUnlink(id));
  }

  @Test
  void onlyOneOfTwoSimultaneousReleasesApplies() throws Exception {
    var shipped = slip(10);
    long id = result(AUCTION, "10-1", 6, 1000);
    link(id, shipped.lot(), 6);
    long revision = review.detail(id).connection().revision();
    Callable<Object> release =
        () -> review.unlink(id, new UnlinkCollectedAuctionResult(revision, "사유"), "operator");

    assertThat(together(release, release)).isOne();

    assertThat(state(shipped)).isEqualTo(new State(0, 10, 0, ""));
    assertThat(count("auction_collected_unlinks")).isOne();
  }

  @Test
  void aReleaseAndALinkOnTheSameLotKeepItsBalance() throws Exception {
    var shipped = slip(10);
    long linked = result(AUCTION, "10-1", 6, 1000);
    long next = result(AUCTION, "10-2", 4, 1000);
    link(linked, shipped.lot(), 6);
    long revision = review.detail(linked).connection().revision();

    int succeeded =
        together(
            () ->
                review.unlink(linked, new UnlinkCollectedAuctionResult(revision, "사유"), "operator"),
            () -> {
              link(next, shipped.lot(), 4);
              return null;
            });

    // Linking read the lot before locking it, so it may be refused; the release never is.
    assertThat(review.detail(linked).connection()).isNull();
    assertThat(succeeded).isEqualTo(review.detail(next).connection() == null ? 1 : 2);
    assertThat(state(shipped))
        .isEqualTo(succeeded == 2 ? new State(4, 6, 4_000, "4") : new State(0, 10, 0, ""));
  }

  /** Runs both at once and returns how many succeeded; the rest must be conflicts. */
  private static int together(Callable<Object> first, Callable<Object> second) throws Exception {
    var start = new CountDownLatch(1);
    try (var pool = Executors.newFixedThreadPool(2)) {
      List<Future<Boolean>> running =
          List.of(first, second).stream()
              .map(
                  task ->
                      pool.submit(
                          () -> {
                            start.await();
                            try {
                              task.call();
                              return true;
                            } catch (ConflictException
                                | OptimisticLockingFailureException conflict) {
                              return false;
                            }
                          }))
              .toList();
      start.countDown();
      int succeeded = 0;
      for (var task : running) if (task.get(15, TimeUnit.SECONDS)) succeeded++;
      return succeeded;
    }
  }

  private void assertBlocked(long id, AuctionResultReleaseBlocker reason) {
    var connection = review.detail(id).connection();
    assertThat(connection.releasable()).isFalse();
    assertThat(connection.blockers()).singleElement().extracting("reason").isEqualTo(reason);
    assertThat(review.previewUnlink(id).blockers()).isEqualTo(connection.blockers());
    assertThatThrownBy(() -> unlink(id))
        .isInstanceOfSatisfying(
            ConflictException.class,
            error -> assertThat(error.getCode()).isEqualTo("COLLECTED_RESULT_RELEASE_BLOCKED"));
  }

  private static void assertStale(Callable<?> action) {
    assertThatThrownBy(action::call)
        .isInstanceOfSatisfying(
            ConflictException.class,
            error -> assertThat(error.getCode()).isEqualTo("COLLECTED_RESULT_CHANGED"));
  }

  private void unlink(long id) {
    review.unlink(
        id,
        new UnlinkCollectedAuctionResult(review.detail(id).connection().revision(), "잘못 연결"),
        "operator");
  }

  private CorrectCollectedAuctionResult correction(
      long id, int quantity, int unitPrice, boolean relink) {
    var detail = review.detail(id);
    return new CorrectCollectedAuctionResult(
        detail.observationId(),
        "원본 확인",
        null,
        "미니퍼플",
        "2송이",
        null,
        quantity,
        unitPrice,
        quantity * unitPrice,
        detail.connection().revision(),
        relink);
  }

  private PreviewCollectedAuctionCorrection preview(long id, int quantity, int unitPrice) {
    var detail = review.detail(id);
    return new PreviewCollectedAuctionCorrection(
        detail.observationId(),
        detail.connection().revision(),
        null,
        "미니퍼플",
        "2송이",
        null,
        quantity,
        unitPrice,
        quantity * unitPrice,
        true);
  }

  private void link(long id, long lot, int quantity) {
    confirm(id, new CollectedAuctionAllocation(lot, quantity));
  }

  private void confirm(long id, CollectedAuctionAllocation... allocations) {
    var detail = review.detail(id);
    review.confirm(
        id,
        new ConfirmCollectedAuctionResult(
            detail.observationId(), detail.correctionId(), Arrays.asList(allocations)),
        "operator");
  }

  private long result(LocalDate date, String number, int quantity, int unitPrice) throws Exception {
    var payload =
        new ObjectMapper()
            .readTree(
                """
                {"schemaVersion":2,"auctionDate":"%s","senderFaxNumber":"%s","rows":[
                   {"page":1,"row":1,"auctionNumber":"%s","itemName":"미니퍼플","grade":"2송이",
                    "quantity":%d,"unitPrice":%d,"saleAmount":%d}]}
                """
                    .formatted(date, SENDER, number, quantity, unitPrice, quantity * unitPrice));
    assertThat(
            imports.store(
                new Document(
                    number,
                    number + "/fax.tif",
                    1,
                    Instant.parse("2026-06-30T01:00:00Z"),
                    payload)))
        .isPresent();
    return results.rows(date, house, number, null, 0, 1).getFirst().id();
  }

  /** Lot quantities, slip amount and the quantities of its result lines in date order. */
  private record State(int sold, int waiting, long amount, String lines) {}

  private State state(Slip slip) {
    var lot = lots.findById(slip.lot()).orElseThrow();
    var lines =
        jdbc.queryForObject(
            """
            SELECT coalesce(string_agg(line.quantity::text, ',' ORDER BY line.auction_date, line.id), '')
              FROM auction_result_lines line JOIN auction_attempts a ON a.id = line.auction_attempt_id
             WHERE a.shipment_lot_id = ?
            """,
            String.class,
            slip.lot());
    return new State(
        lot.getSoldQuantity(),
        lot.getWaitingQuantity(),
        sales.getSalesSlip(slip.slip()).totalAmount(),
        lines);
  }

  private List<Integer> rounds(long lot) {
    return jdbc.queryForList(
        "SELECT attempt_no FROM auction_attempts WHERE shipment_lot_id = ? ORDER BY auction_date",
        Integer.class,
        lot);
  }

  private long line(long id) {
    return jdbc.queryForObject(
        "SELECT line_id FROM auction_collected_allocations WHERE result_id = ?", Long.class, id);
  }

  private long count(String table) {
    return jdbc.queryForObject("SELECT count(*) FROM " + table, Long.class);
  }

  private record Slip(long lot, long slip) {}

  private Slip slip(int quantity) {
    var shipment = new AuctionShipment(SHIPMENT, house, PartnerType.AUCTION_HOUSE);
    var lot = new AuctionShipmentLot("카틀레야", "미니퍼플", "2송이", null, quantity);
    shipment.addLot(lot);
    shipments.saveAndFlush(shipment);
    var slip =
        new SalesSlip(
            SHIPMENT,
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
                        new Variety("UNLINK", "카틀레야", "미니퍼플", null, "3치", true, null, null)));
    var item = new SalesSlipItem(lot.getId(), "미니퍼플", "카틀레야", "2송이", quantity, 0, null);
    item.assignVariety(variety.getId());
    slip.addItem(item);
    slips.saveAndFlush(slip);
    return new Slip(lot.getId(), slip.getId());
  }
}
