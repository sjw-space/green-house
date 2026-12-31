package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionImportService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CollectedAuctionAllocation;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.ConfirmCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.UnlinkCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource.Document;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/** Correcting a completed slip, its shipment and its receivable together (V72). */
@Tag("work-e2e")
class SalesSlipCorrectionPostgresE2ETest extends WorkE2ETestBase {
  private static final LocalDate SHIPMENT = LocalDate.of(2026, 6, 20);
  private static final LocalDate AUCTION = SHIPMENT.plusDays(1);
  private static final String SENDER = "05001112222";
  @Autowired CollectedAuctionImportService imports;
  @Autowired CollectedAuctionReviewService review;
  @Autowired CollectedAuctionResultRepository results;
  @Autowired BusinessPartnerRepository partners;
  @Autowired VarietyRepository varieties;
  @Autowired JdbcTemplate jdbc;
  @Autowired PostgresE2eReset reset;
  private long house;
  private long buyer;
  private long purple;
  private long white;

  @BeforeEach
  void clearFixture() {
    reset.reset();
    house = partner("시험경매장", PartnerType.AUCTION_HOUSE);
    buyer = partner("시험거래처", PartnerType.WHOLESALE);
    purple = variety("카틀레야", "미니퍼플");
    white = variety("팔레놉시스", "시험화이트");
    jdbc.update(
        "INSERT INTO auction_house_fax_senders (sender_number, auction_house_id) VALUES (?, ?)",
        SENDER,
        house);
  }

  @Test
  void correctsAnAuctionSlipAndItsShipmentTogether() throws Exception {
    long slip = auctionSlip(item(purple, "미니퍼플", 100, 25), item(white, "시험화이트", 30, 3));
    var items = items(slip);
    link(result("10-1", 92, 1000), lot(items.get(0)), 92);
    var linked = items(slip);

    var state = get("/api/sales-slips/" + slip + "/correction").data();
    assertThat(state.path("blockers")).isEmpty();
    assertThat(state.path("dateLock").asText()).isEqualTo("RESULT_LINKED");
    assertThat(state.path("addLock").isNull()).isTrue();
    assertThat(state.path("items").get(0).path("linkedQuantity").asInt()).isEqualTo(92);
    assertThat(state.path("items").get(0).path("removeLock").asText()).isEqualTo("RESULT_LINKED");
    assertThat(state.path("items").get(1).path("removeLock").isNull()).isTrue();

    // 100 -> 112, the unlinked item leaves, and a missing one is added.
    var correction = correction(slip);
    edit(correction, 0).put("quantity", 112).put("boxes", 28);
    correction.withArray("items").remove(1);
    correction
        .withArray("items")
        .addObject()
        .put("varietyId", white)
        .put("spec", "1송이")
        .put("unit", 15)
        .put("boxes", 1)
        .put("quantity", 15);

    var preview = preview(slip, correction);
    assertThat(preview.path("issues")).isEmpty();
    assertThat(preview.path("changes").findValuesAsText("field"))
        .containsExactly("BOXES", "QUANTITY", "QUANTITY", "QUANTITY");
    assertThat(preview.path("changes").findValuesAsText("kind"))
        .containsExactly("CHANGED", "CHANGED", "ADDED", "REMOVED");
    var effect = preview.path("effect");
    assertThat(effect.path("quantityBefore").asInt()).isEqualTo(130);
    assertThat(effect.path("quantityAfter").asInt()).isEqualTo(127);
    assertThat(effect.path("waiting").get(0).path("before").asInt()).isEqualTo(8);
    assertThat(effect.path("waiting").get(0).path("after").asInt()).isEqualTo(20);
    assertThat(effect.path("totalAmountAfter").asInt()).isEqualTo(92_000);
    assertThat(effect.path("receivableChange").isNull()).isTrue();
    assertThat(items(slip)).isEqualTo(linked);

    var saved = save(slip, correction, "결과표에 112개가 팔림");
    assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
    var after = saved.data().path("items");
    assertThat(after.size()).isEqualTo(2);
    assertThat(after.get(0).path("quantity").asInt()).isEqualTo(112);
    assertThat(after.get(0).path("auctionLot").path("soldQuantity").asInt()).isEqualTo(92);
    assertThat(after.get(0).path("auctionLot").path("waitingQuantity").asInt()).isEqualTo(20);
    assertThat(after.get(1).path("itemName").asText()).isEqualTo("시험화이트");
    assertThat(after.get(1).path("auctionLot").path("waitingQuantity").asInt()).isEqualTo(15);
    assertThat(items(slip)).isEqualTo(after);
    assertThat(saved.data().path("totalAmount").asInt()).isEqualTo(92_000);
    assertThat(saved.data().path("correctionCount").asInt()).isOne();
    assertThat(
            jdbc.queryForList(
                "SELECT variety_name, shipment_grade, boxes, shipped_quantity FROM auction_shipment_lots ORDER BY id"))
        .containsExactly(
            Map.of(
                "variety_name",
                "미니퍼플",
                "shipment_grade",
                "2송이",
                "boxes",
                28,
                "shipped_quantity",
                112),
            Map.of(
                "variety_name",
                "시험화이트",
                "shipment_grade",
                "1송이",
                "boxes",
                1,
                "shipped_quantity",
                15));

    var history = get("/api/sales-slips/" + slip + "/corrections").data();
    assertThat(history.path("totalElements").asInt()).isOne();
    var record = history.path("content").get(0);
    assertThat(record.path("reason").asText()).isEqualTo("결과표에 112개가 팔림");
    // Stored in UTC, shown in the farm's time.
    assertThat(LocalDateTime.parse(record.path("correctedAt").asText()))
        .isCloseTo(LocalDateTime.now(ZoneId.of("Asia/Seoul")), within(10, ChronoUnit.MINUTES));
    assertThat(record.path("changes")).isEqualTo(preview.path("changes"));
    assertThat(
            jdbc.queryForObject(
                "SELECT removed_lots -> 0 ->> 'shippedQuantity' FROM sales_slip_corrections",
                String.class))
        .isEqualTo("30");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM auction_lot_status_history WHERE reason = '출하 수량 정정' AND new_waiting_quantity = 20",
                Integer.class))
        .isOne();
  }

  @Test
  void keepsWhatALinkedResultWasMatchedTo() throws Exception {
    long slip = auctionSlip(item(purple, "미니퍼플", 100, 25));
    long result = result("10-1", 92, 1000);
    link(result, lot(items(slip).get(0)), 92);

    assertIssue(slip, "QUANTITY_BELOW_LINKED", item -> item.put("quantity", 91));
    assertIssue(slip, "VARIETY_LOCKED", item -> item.put("varietyId", white));
    assertIssue(slip, "SPEC_LOCKED", item -> item.put("spec", "1송이"));
    var date = correction(slip).put("saleDate", SHIPMENT.minusDays(1).toString());
    assertThat(preview(slip, date).path("issues").get(0).path("code").asText())
        .isEqualTo("DATE_LOCKED");
    assertBlocked(save(slip, date, "사유"));
    assertThat(count("sales_slip_corrections")).isZero();

    // Exactly the linked quantity fits and leaves nothing waiting.
    var fitted = correction(slip);
    edit(fitted, 0).put("quantity", 92);
    var saved = save(slip, fitted, "실제 출하 92");
    assertThat(saved.data().path("items").get(0).path("auctionLot").path("stage").asText())
        .isEqualTo("CLOSED");

    // Once the link is released the same values can be corrected, and the row can be linked again.
    review.unlink(
        result,
        new UnlinkCollectedAuctionResult(review.detail(result).connection().revision(), "잘못 연결"),
        "operator");
    var renamed = correction(slip).put("saleDate", SHIPMENT.minusDays(1).toString());
    edit(renamed, 0).put("varietyId", white).put("spec", "1송이");
    saved = save(slip, renamed, "다른 품종으로 적음");
    assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
    assertThat(saved.data().path("items").get(0).path("itemName").asText()).isEqualTo("시험화이트");
    assertThat(
            jdbc.queryForMap(
                "SELECT s.shipment_date::text AS day, l.item_name, l.variety_name FROM auction_shipments s JOIN auction_shipment_lots l ON l.shipment_id = s.id"))
        .containsEntry("day", SHIPMENT.minusDays(1).toString())
        .containsEntry("item_name", "팔레놉시스")
        .containsEntry("variety_name", "시험화이트");
  }

  @Test
  void correctsADirectSaleWithItsReceivable() throws Exception {
    long slip = directSlip(3, 7000);
    assertThat(receivable()).isEqualTo(21_000);
    var correction = correction(slip).put("saleDate", SHIPMENT.plusDays(3).toString());
    edit(correction, 0).put("quantity", 30).put("varietyId", white).put("unitPrice", 8000);

    var effect = preview(slip, correction).path("effect");
    assertThat(effect.path("receivableChange").asLong()).isEqualTo(219_000);
    assertThat(effect.path("amounts").get(0).path("after").asLong()).isEqualTo(240_000);

    var saved = save(slip, correction, "수량 30을 3으로 잘못 입력함");
    assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
    assertThat(saved.data().path("totalAmount").asInt()).isEqualTo(240_000);
    assertThat(saved.data().path("remainingAmount").asInt()).isEqualTo(240_000);
    assertThat(saved.data().path("expectedPaymentDate").asText())
        .isEqualTo(effect.path("expectedPaymentDateAfter").asText());
    assertThat(saved.data().path("financialReviewRequired").asBoolean()).isFalse();
    assertThat(receivable()).isEqualTo(240_000);
    assertThat(
            jdbc.queryForMap(
                "SELECT sale.total_amount, sale.sale_date::text AS day, price.priced_quantity, price.unit_price FROM direct_sales sale JOIN direct_sale_prices price USING (sales_slip_id)"))
        .containsEntry("total_amount", 240_000)
        .containsEntry("day", SHIPMENT.plusDays(3).toString())
        .containsEntry("priced_quantity", 30)
        .containsEntry("unit_price", 8000);

    var fewer = correction(slip);
    fewer.withArray("items").addObject().put("varietyId", white).put("quantity", 1);
    assertThat(preview(slip, fewer).path("issues").get(0).path("code").asText())
        .isEqualTo("ADD_LOCKED");
  }

  @Test
  void moneyOrAPriceChangeOnTheSlipGoesFirst() throws Exception {
    long slip = directSlip(10, 1000);
    long itemId = items(slip).get(0).path("id").asLong();
    var correction = correction(slip);
    edit(correction, 0).put("quantity", 4);

    var change =
        post(
            "/api/sales-slips/" + slip + "/direct-changes/price-adjustments",
            """
            {"itemId":%d,"quantity":8,"unitPrice":900,"changeDate":"%s","reason":"할인"}
            """
                .formatted(itemId, SHIPMENT),
            Map.of("Idempotency-Key", "adjust"));
    assertThat(change.status()).as(change.body().toString()).isEqualTo(200);
    assertThat(preview(slip, correction).path("blockers").get(0).asText())
        .isEqualTo("COMMERCIAL_CHANGE_ACTIVE");
    assertBlocked(save(slip, correction, "사유"));

    var canceled =
        post(
            "/api/sales-slips/%d/direct-changes/%d/cancel"
                .formatted(slip, change.data().path("changeId").asLong()),
            "{\"changeDate\":\"%s\",\"reason\":\"취소\"}".formatted(SHIPMENT),
            Map.of("Idempotency-Key", "cancel"));
    assertThat(canceled.status()).as(canceled.body().toString()).isEqualTo(200);
    // Fewer than the canceled adjustment covered: its history stays readable.
    assertThat(save(slip, correction, "수량 오기").status()).isEqualTo(200);
    var changes = get("/api/sales-slips/" + slip + "/direct-changes").data();
    assertThat(changes.path("currentAmount").asInt()).isEqualTo(4_000);
    assertThat(changes.path("portions").get(0).path("quantity").asInt()).isEqualTo(4);
    assertThat(changes.path("history").path("totalElements").asInt()).isEqualTo(2);

    var note = correction(slip).put("memo", "할인 전 메모");
    assertThat(preview(slip, note).path("blockers")).isEmpty();

    var paid =
        post(
            "/api/sales-slips/" + slip + "/confirm-payment",
            "{\"amount\":1000,\"paymentDate\":\"%s\",\"idempotencyKey\":\"paid\"}"
                .formatted(SHIPMENT));
    assertThat(paid.status()).as(paid.body().toString()).isEqualTo(200);
    var blocked = correction(slip);
    edit(blocked, 0).put("quantity", 5);
    assertThat(preview(slip, blocked).path("blockers").get(0).asText())
        .isEqualTo("PAYMENT_ALLOCATED");
    assertBlocked(save(slip, blocked, "사유"));
    assertThat(receivable()).isEqualTo(3_000);

    // Memos touch no money, so they can be corrected and the amounts stay as they are.
    var state = get("/api/sales-slips/" + slip + "/correction").data();
    assertThat(state.path("blockers").get(0).asText()).isEqualTo("PAYMENT_ALLOCATED");
    assertThat(state.path("memoCorrectable").asBoolean()).isTrue();
    var memos = correction(slip).put("memo", "고친 메모").put("internalMemo", "농장 메모");
    edit(memos, 0).put("memo", " 고친 품목 메모 ");
    var preview = preview(slip, memos);
    assertThat(preview.path("blockers")).isEmpty();
    assertThat(preview.path("effect").isNull()).isTrue();
    // The internal memo is the farm's own note and is not part of the history.
    assertThat(preview.path("changes").findValuesAsText("field"))
        .containsExactly("SLIP_MEMO", "ITEM_MEMO");
    var saved = save(slip, memos, "메모 오기");
    assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
    assertThat(saved.data().path("memo").asText()).isEqualTo("고친 메모");
    assertThat(saved.data().path("internalMemo").asText()).isEqualTo("농장 메모");
    assertThat(saved.data().path("items").get(0).path("memo").asText()).isEqualTo("고친 품목 메모");
    assertThat(saved.data().path("paidAmount").asInt()).isEqualTo(1_000);
    assertThat(saved.data().path("remainingAmount").asInt()).isEqualTo(3_000);
    assertThat(receivable()).isEqualTo(3_000);
  }

  @Test
  void correctsTheMemosOfAnAuctionSlipAndItsLots() throws Exception {
    long slip = auctionSlip(item(purple, "미니퍼플", 100, 25), item(white, "시험화이트", 30, 3));
    link(result("10-1", 92, 1000), lot(items(slip).get(0)), 92);
    var before = items(slip);
    var correction = correction(slip).putNull("memo");
    edit(correction, 0).put("memo", "꽃대 짧음");

    var saved = save(slip, correction, "메모 누락");

    assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
    assertThat(saved.data().path("memo").isNull()).isTrue();
    assertThat(saved.data().path("items").get(0).path("auctionLot"))
        .isEqualTo(before.get(0).path("auctionLot"));
    assertThat(
            jdbc.queryForList(
                "SELECT coalesce(memo, '-') FROM auction_shipment_lots ORDER BY id", String.class))
        .containsExactly("꽃대 짧음", "-");
    assertThat(
            jdbc.queryForObject(
                "SELECT changes -> 0 ->> 'before' FROM sales_slip_corrections", String.class))
        .isEqualTo("인쇄 메모");
  }

  @Test
  void rejectsAScreenThatShowsAnOlderSlip() throws Exception {
    long slip = auctionSlip(item(purple, "미니퍼플", 100, 25));
    var first = correction(slip);
    edit(first, 0).put("quantity", 90);
    var second = first.deepCopy();
    edit(second, 0).put("quantity", 80);

    var statuses =
        together(() -> save(slip, first, "하나"), () -> save(slip, second, "둘")).stream()
            .map(ApiResult::status)
            .sorted()
            .toList();

    assertThat(statuses).containsExactly(200, 409);
    assertThat(count("sales_slip_corrections")).isOne();
    var stale = save(slip, first, "다시");
    assertThat(stale.status()).isEqualTo(409);
    assertThat(stale.body().path("error").path("code").asText())
        .isEqualTo("SALES_SLIP_CORRECTION_STALE");
    var unchanged = save(slip, correction(slip), "그대로");
    assertThat(unchanged.status()).isEqualTo(400);
  }

  @Test
  void aCorrectionAndALinkOnTheSameLotKeepItsBalance() throws Exception {
    long slip = auctionSlip(item(purple, "미니퍼플", 100, 25));
    long lot = lot(items(slip).get(0));
    long result = result("10-1", 60, 1000);
    var correction = correction(slip);
    edit(correction, 0).put("quantity", 50);

    var outcome =
        together(
            () -> save(slip, correction, "실제 출하 50"),
            () -> {
              try {
                link(result, lot, 60);
              } catch (RuntimeException refused) {
                return null;
              }
              return null;
            });

    var row =
        jdbc.queryForMap(
            "SELECT shipped_quantity, sold_quantity, waiting_quantity FROM auction_shipment_lots");
    boolean corrected = outcome.getFirst().status() == 200;
    assertThat(row)
        .isEqualTo(
            corrected
                ? Map.of("shipped_quantity", 50, "sold_quantity", 0, "waiting_quantity", 50)
                : Map.of("shipped_quantity", 100, "sold_quantity", 60, "waiting_quantity", 40));
  }

  @Test
  void theInternalMemoChangesWithoutACorrection() throws Exception {
    long slip = directSlip(3, 7000);
    var saved =
        putJson(
            "/api/sales-slips/" + slip + "/internal-memo", "{\"internalMemo\":\" 종이에는 31로 적힘 \"}");
    assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
    assertThat(saved.data().path("internalMemo").asText()).isEqualTo("종이에는 31로 적힘");
    assertThat(saved.data().path("memo").asText()).isEqualTo("인쇄 메모");
    assertThat(saved.data().path("correctionCount").asInt()).isZero();
    assertThat(count("sales_slip_corrections")).isZero();

    patchJson("/api/sales-slips/" + slip + "/sales-status", "{\"salesStatus\":\"취소\"}");
    assertThat(
            get("/api/sales-slips/" + slip + "/correction").data().path("blockers").get(0).asText())
        .isEqualTo("NOT_COMPLETED");
    assertThat(
            putJson("/api/sales-slips/" + slip + "/internal-memo", "{\"internalMemo\":null}")
                .data()
                .path("internalMemo")
                .isNull())
        .isTrue();
  }

  private interface Edit {
    void apply(ObjectNode item);
  }

  private void assertIssue(long slip, String code, Edit edit) throws Exception {
    var correction = correction(slip);
    edit.apply(edit(correction, 0));
    assertThat(preview(slip, correction).path("issues").get(0).path("code").asText())
        .isEqualTo(code);
    assertBlocked(save(slip, correction, "사유"));
  }

  private static void assertBlocked(ApiResult result) {
    assertThat(result.status()).as(result.body().toString()).isEqualTo(409);
    assertThat(result.body().path("error").path("code").asText())
        .isEqualTo("SALES_SLIP_CORRECTION_BLOCKED");
  }

  private static List<ApiResult> together(Callable<ApiResult> first, Callable<ApiResult> second)
      throws Exception {
    var start = new CountDownLatch(1);
    try (var pool = Executors.newFixedThreadPool(2)) {
      List<Future<ApiResult>> running =
          List.of(first, second).stream()
              .map(
                  task ->
                      pool.submit(
                          () -> {
                            start.await();
                            return task.call();
                          }))
              .toList();
      start.countDown();
      var finished = new ArrayList<ApiResult>();
      for (var task : running) finished.add(task.get(15, TimeUnit.SECONDS));
      return finished;
    }
  }

  /** The current values of a slip as a correction that changes nothing. */
  private ObjectNode correction(long slip) throws Exception {
    var document = get("/api/sales-slips/" + slip).data();
    var correction = objectMapper.createObjectNode();
    correction.put("correctionCount", document.path("correctionCount").asInt());
    correction.put("saleDate", document.path("saleDate").asText());
    correction.set("memo", document.path("memo"));
    correction.set("internalMemo", document.path("internalMemo"));
    for (var item : document.path("items")) {
      var value = correction.withArray("items").addObject();
      value.set("itemId", item.path("id"));
      for (var field : List.of("varietyId", "spec", "unit", "boxes", "quantity", "memo"))
        value.set(field, item.path(field));
    }
    return correction;
  }

  private static ObjectNode edit(ObjectNode correction, int index) {
    return (ObjectNode) correction.path("items").get(index);
  }

  private JsonNode preview(long slip, ObjectNode correction) throws Exception {
    var result = post("/api/sales-slips/" + slip + "/corrections/preview", correction.toString());
    assertThat(result.status()).as(result.body().toString()).isEqualTo(200);
    return result.data();
  }

  private ApiResult save(long slip, ObjectNode correction, String reason) throws Exception {
    var body = objectMapper.createObjectNode().put("reason", reason);
    body.set("correction", correction);
    return post("/api/sales-slips/" + slip + "/corrections", body.toString());
  }

  private JsonNode items(long slip) throws Exception {
    return get("/api/sales-slips/" + slip).data().path("items");
  }

  private static long lot(JsonNode item) {
    return item.path("auctionShipmentLotId").asLong();
  }

  private String item(long variety, String name, int quantity, int boxes) {
    return """
        {"varietyId":%d,"itemName":"%s","genus":"카틀레야","spec":"2송이","unit":4,"boxes":%d,
         "quantity":%d,"unitPrice":0,"allocations":[]}
        """
        .formatted(variety, name, boxes, quantity);
  }

  private long auctionSlip(String... items) throws Exception {
    return create("AUCTION", "출하 완료", house, String.join(",", items));
  }

  private long directSlip(int quantity, int unitPrice) throws Exception {
    return create(
        "DIRECT",
        "출고 완료",
        buyer,
        """
        {"varietyId":%d,"itemName":"미니퍼플","genus":"카틀레야","quantity":%d,"unitPrice":%d,"allocations":[]}
        """
            .formatted(purple, quantity, unitPrice));
  }

  private long create(String type, String status, long partner, String items) throws Exception {
    var created =
        post(
            "/api/sales-slips",
            """
            {"saleDate":"%s","salesType":"%s","partnerId":%d,"salesStatus":"%s","memo":"인쇄 메모",
             "recordOnly":true,"items":[%s]}
            """
                .formatted(SHIPMENT, type, partner, status, items),
            Map.of("Idempotency-Key", UUID.randomUUID().toString()));
    assertThat(created.status()).as(created.body().toString()).isEqualTo(201);
    return created.data().path("id").asLong();
  }

  private void link(long id, long lot, int quantity) {
    var detail = review.detail(id);
    review.confirm(
        id,
        new ConfirmCollectedAuctionResult(
            detail.observationId(),
            detail.correctionId(),
            List.of(new CollectedAuctionAllocation(lot, quantity))),
        "operator");
  }

  private long result(String number, int quantity, int unitPrice) throws Exception {
    var payload =
        objectMapper.readTree(
            """
            {"schemaVersion":2,"auctionDate":"%s","senderFaxNumber":"%s","rows":[
               {"page":1,"row":1,"auctionNumber":"%s","itemName":"미니퍼플","grade":"2송이",
                "quantity":%d,"unitPrice":%d,"saleAmount":%d}]}
            """
                .formatted(AUCTION, SENDER, number, quantity, unitPrice, quantity * unitPrice));
    assertThat(
            imports.store(
                new Document(
                    number,
                    number + "/fax.tif",
                    1,
                    Instant.parse("2026-06-30T01:00:00Z"),
                    payload)))
        .isPresent();
    return results.rows(AUCTION, house, number, null, 0, 1).getFirst().id();
  }

  private long receivable() {
    return jdbc.queryForObject(
        "SELECT receivable_balance FROM partner_balance_summaries WHERE partner_id = ?",
        Long.class,
        buyer);
  }

  private long count(String table) {
    return jdbc.queryForObject("SELECT count(*) FROM " + table, Long.class);
  }

  private long partner(String name, PartnerType type) {
    return partners.saveAndFlush(new BusinessPartner(name, type, null, null, null, null)).getId();
  }

  private long variety(String genus, String name) {
    return varieties
        .findByGenusAndName(genus, name)
        .orElseGet(
            () ->
                varieties.saveAndFlush(
                    new Variety("CORRECT-" + name, genus, name, null, "3치", true, null, null)))
        .getId();
  }
}
