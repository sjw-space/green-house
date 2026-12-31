package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;

import com.greenhouse.backend.farm.mutation.verification.OrchidGroupLedgerReconciliationService;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingRulesService;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.VarietyAlias;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import com.greenhouse.backend.support.OrchidGroupLedgerTestFixture;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Merging two varieties into one (V74), with the orchid group write fence active. */
@Tag("work-e2e")
class VarietyMergePostgresE2ETest extends WorkE2ETestBase {
  @Autowired WorkTestDataSeeder seeder;
  @Autowired OrchidGroupLedgerTestFixture ledger;
  @Autowired OrchidGroupLedgerReconciliationService reconciliation;
  @Autowired AuctionMatchingRulesService rules;
  @Autowired VarietyRepository varieties;
  @Autowired BusinessPartnerRepository partners;
  @Autowired PlatformTransactionManager transactions;
  @Autowired JdbcTemplate jdbc;

  private Variety kept;
  private Variety merged;
  private long keptGroup;
  private long group;
  private long emptied;
  private long canceled;

  @BeforeEach
  void setUp() {
    seeder.reset();
    kept = variety("저녁놀", "가속", null);
    merged = variety("노을빛", "가속", "노을");
    List<Long> zones =
        jdbc.queryForList("SELECT id FROM bed_zones ORDER BY id LIMIT 2", Long.class);
    keptGroup = group(kept, zones.get(0), 100, "정상", 1);
    group = group(merged, zones.get(1), 40, "정상", 1);
    // Closed groups keep the place where they stood, which another group may use by now.
    emptied = group(merged, zones.get(0), 0, "종료", 2);
    canceled = group(merged, zones.get(0), 0, "생성 취소", 3);
    var key = UUID.randomUUID();
    ledger.seedBaseline(key, LocalDate.of(2026, 8, 20), "1.0.0");
    ledger.activate(key);
  }

  @Test
  void everyReferenceMovesAndWrittenNamesStay() throws Exception {
    long recorded = slip(merged, null);
    long reserved = slip(merged, group);
    long inbound = inbound(merged);
    long ruleVersion = rules.current().version();

    var preview =
        get("/api/varieties/%d/merge-preview?otherVarietyId=%d"
                .formatted(kept.getId(), merged.getId()))
            .data();
    var side = preview.path("varieties").get(1);
    assertThat(side.path("name").asText()).isEqualTo("노을빛");
    assertThat(side.path("orchidGroupCount").asLong()).isEqualTo(1);
    assertThat(side.path("quantity").asLong()).isEqualTo(40);
    assertThat(side.path("salesItemCount").asLong()).isEqualTo(2);
    assertThat(side.path("inboundRecordCount").asLong()).isEqualTo(1);
    assertThat(preview.path("genusDiffers").asBoolean()).isFalse();

    var response = merge(kept, merged, "\"reason\":\" 저녁놀의 예전 이름 \"");
    assertThat(response.status()).as(response.body().toString()).isEqualTo(200);
    assertThat(response.data().path("alias").asText()).isEqualTo("노을빛, 노을");
    assertThat(response.data().path("connectedGroupCount").asLong()).isEqualTo(2);
    assertThat(response.data().path("totalQuantity").asLong()).isEqualTo(140);

    assertThat(varieties.existsById(merged.getId())).isFalse();
    assertThat(
            jdbc.queryForList(
                "SELECT id FROM orchid_groups WHERE variety_id = ? AND variety_name = '저녁놀' ORDER BY id",
                Long.class,
                kept.getId()))
        .containsExactly(keptGroup, group, emptied, canceled);
    assertThat(
            jdbc.queryForObject(
                "SELECT variety_id FROM inbound_records WHERE id = ?", Long.class, inbound))
        .isEqualTo(kept.getId());
    for (long slip : List.of(recorded, reserved)) {
      var item = get("/api/sales-slips/" + slip).data().path("items").get(0);
      assertThat(item.path("varietyId").asLong()).isEqualTo(kept.getId());
      assertThat(item.path("itemName").asText()).isEqualTo("노을빛");
    }
    assertThat(
            jdbc.queryForObject(
                "SELECT variety_id FROM sales_orchid_group_snapshots WHERE snapshot_type = 'CREATION'",
                Long.class))
        .isEqualTo(merged.getId());

    var record = get("/api/varieties/" + kept.getId() + "/merges").data();
    assertThat(record).hasSize(1);
    assertThat(record.get(0).path("mergedName").asText()).isEqualTo("노을빛");
    assertThat(record.get(0).path("reason").asText()).isEqualTo("저녁놀의 예전 이름");
    assertThat(record.get(0).path("orchidGroupCount").asInt()).isEqualTo(1);
    assertThat(record.get(0).path("salesItemCount").asInt()).isEqualTo(2);
    assertThat(record.get(0).path("inboundRecordCount").asInt()).isEqualTo(1);
    assertThat(targets("ORCHID_GROUP")).containsExactly(group, emptied, canceled);
    assertThat(targets("SALES_SLIP_ITEM")).hasSize(2);
    assertThat(targets("INBOUND_RECORD")).containsExactly(inbound);
    assertThat(
            jdbc.queryForList(
                "SELECT action FROM audit_events WHERE entity_type = 'VARIETY' ORDER BY id",
                String.class))
        .containsExactly("UPDATED", "MERGED");

    assertThat(rules.current().version()).isEqualTo(ruleVersion + 1);
    assertThat(rules.current().varietyAliases()).contains(new VarietyAlias("노을빛", "저녁놀", null));

    // The reserved slip still ships from the moved group, and the ledger still adds up.
    var shipped =
        patchJson("/api/sales-slips/" + reserved + "/sales-status", "{\"salesStatus\":\"출고 완료\"}");
    assertThat(shipped.status()).as(shipped.body().toString()).isEqualTo(200);
    assertThat(
            jdbc.queryForObject(
                "SELECT quantity FROM orchid_groups WHERE id = ?", Integer.class, group))
        .isEqualTo(35);
    var report = reconciliation.reconcile();
    assertThat(report.ready()).as(report.issues().toString()).isTrue();
  }

  @Test
  void differentGeneraNeedAConfirmation() throws Exception {
    var other = variety("노을빛", "나속", null);

    var refused = merge(kept, other, "\"genusMismatchConfirmed\":false");
    assertThat(refused.status()).isEqualTo(409);
    assertThat(refused.body().toString()).contains("VARIETY_MERGE_GENUS_UNCONFIRMED");
    assertThat(varieties.existsById(other.getId())).isTrue();

    assertThat(merge(kept, other, "\"genusMismatchConfirmed\":true").status()).isEqualTo(200);
    // 가속 still has a variety of that name, so the new alias is limited to the genus.
    assertThat(rules.current().varietyAliases()).contains(new VarietyAlias("노을빛", "저녁놀", "나속"));
  }

  @Test
  void anInactiveVarietyCannotTakeOverAnActiveOne() throws Exception {
    assertThat(patchJson("/api/varieties/" + kept.getId() + "/deactivate", "").status())
        .isEqualTo(200);
    assertThat(merge(kept, merged, "\"reason\":null").status()).isEqualTo(400);
    assertThat(merge(merged, kept, "\"reason\":null").status()).isEqualTo(200);
    assertThat(merge(merged, merged, "\"reason\":null").status()).isEqualTo(400);
  }

  @Test
  void earlierMergesFollowTheKeptVarietyWhenItIsMergedAgain() throws Exception {
    var last = variety("하늘별", "가속", null);
    assertThat(merge(kept, merged, "\"reason\":null").status()).isEqualTo(200);
    assertThat(merge(last, kept, "\"reason\":null").status()).isEqualTo(200);

    var records = get("/api/varieties/" + last.getId() + "/merges").data();
    assertThat(records.findValuesAsText("mergedName")).containsExactly("저녁놀", "노을빛");
    assertThat(records.findValuesAsText("keptName")).containsExactly("하늘별", "저녁놀");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM orchid_groups WHERE variety_id = ?",
                Long.class,
                last.getId()))
        .isEqualTo(4);
    assertThat(
            jdbc.queryForObject(
                "SELECT alias FROM varieties WHERE id = ?", String.class, last.getId()))
        .isEqualTo("저녁놀, 노을빛, 노을");
  }

  @Test
  void aRecordAddedMeanwhileRollsTheWholeMergeBack() throws Exception {
    long ruleVersion = rules.current().version();
    var merging =
        new TransactionTemplate(transactions)
            .execute(
                status -> {
                  inbound(merged);
                  var request = CompletableFuture.supplyAsync(() -> mergeQuietly(kept, merged));
                  awaitBlockedDelete();
                  return request;
                });

    var response = merging.get(30, TimeUnit.SECONDS);
    assertThat(response.status()).as(response.body().toString()).isEqualTo(409);
    assertThat(response.body().toString()).contains("VARIETY_MERGE_CHANGED");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM orchid_groups WHERE variety_id = ?",
                Long.class,
                merged.getId()))
        .isEqualTo(3);
    assertThat(jdbc.queryForObject("SELECT count(*) FROM variety_merges", Long.class)).isZero();
    assertThat(rules.current().version()).isEqualTo(ruleVersion);
  }

  private void awaitBlockedDelete() {
    for (int i = 0; i < 200; i++) {
      // This transaction would otherwise keep seeing its first look at the activity.
      jdbc.execute("SELECT pg_stat_clear_snapshot()");
      Long waiting =
          jdbc.queryForObject(
              "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock' "
                  + "AND query ILIKE 'delete from varieties%'",
              Long.class);
      if (waiting != null && waiting > 0) return;
      try {
        Thread.sleep(50);
      } catch (InterruptedException exception) {
        throw new IllegalStateException(exception);
      }
    }
    throw new IllegalStateException("The merge did not wait for the open transaction");
  }

  private ApiResult mergeQuietly(Variety into, Variety from) {
    try {
      return merge(into, from, "\"reason\":null");
    } catch (Exception exception) {
      throw new IllegalStateException(exception);
    }
  }

  private ApiResult merge(Variety into, Variety from, String field) throws Exception {
    return post(
        "/api/varieties/" + into.getId() + "/merge",
        "{\"mergedVarietyId\":%d,%s}".formatted(from.getId(), field));
  }

  private List<Long> targets(String type) {
    return jdbc.queryForList(
        "SELECT target_id FROM variety_merge_targets WHERE target_type = ? ORDER BY target_id",
        Long.class,
        type);
  }

  private Variety variety(String name, String genus, String alias) {
    return varieties.saveAndFlush(
        new Variety("VM-" + UUID.randomUUID(), genus, name, alias, null, true, null, null));
  }

  private long group(Variety variety, long zoneId, int quantity, String status, int order) {
    return jdbc.queryForObject(
        """
        INSERT INTO orchid_groups (
          created_at, updated_at, age_year, genus, placement_type, pot_size, pot_size_code,
          quantity, sort_order, status, variety_name, bed_zone_id, split_placement_allowed,
          variety_id, start_position, end_position, reserved_quantity
        ) VALUES (now(), now(), 2, ?, 'POT', '3.5치', 'POT_3_5', ?, ?, ?, ?, ?, FALSE, ?, 0, 5, 0)
        RETURNING id
        """,
        Long.class,
        variety.getGenus(),
        quantity,
        order,
        status,
        variety.getName(),
        zoneId,
        variety.getId());
  }

  private long inbound(Variety variety) {
    return jdbc.queryForObject(
        """
        INSERT INTO inbound_records (
          id, created_at, updated_at, inbound_date, inbound_type, status, variety_id)
        VALUES (nextval('inbound_records_id_seq'), now(), now(), '2026-08-20', 'FLASK_SEEDLING',
                'CANCELED', ?)
        RETURNING id
        """,
        Long.class,
        variety.getId());
  }

  /** A finished slip without a group, or one that reserves 5 plants of a group. */
  private long slip(Variety variety, Long groupId) throws Exception {
    var partner =
        partners.saveAndFlush(
            new BusinessPartner(
                "합치기 거래처 " + UUID.randomUUID(), PartnerType.WHOLESALE, null, null, null, null));
    var created =
        post(
            "/api/sales-slips",
            """
            {"saleDate":"2026-08-20","salesType":"DIRECT","partnerId":%d,%s
             "items":[{"itemName":"%s","genus":"%s","varietyId":%d,"quantity":5,"unitPrice":100,
                       "allocations":[%s]}]}
            """
                .formatted(
                    partner.getId(),
                    groupId == null ? "\"salesStatus\":\"출고 완료\",\"recordOnly\":true," : "",
                    variety.getName(),
                    variety.getGenus(),
                    variety.getId(),
                    groupId == null
                        ? ""
                        : "{\"orchidGroupId\":%d,\"quantity\":5}".formatted(groupId)),
            Map.of("Idempotency-Key", "variety-merge-" + UUID.randomUUID()));
    assertThat(created.status()).as(created.body().toString()).isEqualTo(201);
    return created.data().path("id").asLong();
  }
}
