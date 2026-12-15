package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

@Tag("work-e2e")
@IsolatedPostgresContext
class AuctionLotReviewMigrationPostgresE2ETest extends WorkE2ETestBase {

  @Test
  void backfillsReviewItemsFromLotAndResultStatusesWithoutChangingThem() {
    String database = "auction_review_" + UUID.randomUUID().toString().replace("-", "");
    var admin =
        new JdbcTemplate(
            new DriverManagerDataSource(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));
    admin.execute("CREATE DATABASE " + database);
    var source =
        new DriverManagerDataSource(
            POSTGRES.getJdbcUrl().replace("/" + POSTGRES.getDatabaseName(), "/" + database),
            POSTGRES.getUsername(),
            POSTGRES.getPassword());
    try {
      Flyway.configure().dataSource(source).target("55").load().migrate();
      var jdbc = new JdbcTemplate(source);
      jdbc.execute(
          "INSERT INTO business_partners (id, name, partner_type, created_at, updated_at) VALUES (900, '경매장', 'AUCTION_HOUSE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
      jdbc.execute(
          "INSERT INTO auction_shipments (id, shipment_date, auction_house_id, status, created_at, updated_at) VALUES (900, DATE '2026-10-04', 900, 'SHIPPED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
      // lot id, status, inspection status of its single result line (null: no line)
      var lots =
          List.of(
              new Object[] {901, "RETURNED", "RETURN_INFERRED"},
              new Object[] {902, "PARTIALLY_RETURNED", "RETURN_INFERRED"},
              new Object[] {903, "RETURN_INFERRED", "RETURN_INFERRED"},
              new Object[] {904, "RETURN_INFERRED", null},
              new Object[] {905, "SOLD", "MATCH_FAILED"},
              new Object[] {906, "REVIEW_REQUIRED", null},
              new Object[] {907, "QUANTITY_MISMATCH", "AUTO_MATCHED"},
              new Object[] {908, "PARTIALLY_RETURNED", null},
              new Object[] {909, "SOLD", "AUTO_MATCHED"});
      for (var lot : lots) {
        jdbc.update(
            "INSERT INTO auction_shipment_lots (id, shipment_id, item_name, variety_name, shipped_quantity, sold_quantity, waiting_quantity, returned_quantity, current_status, version, created_at, updated_at) VALUES (?, 900, '난', '품종', 10, 0, 10, 0, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
            lot[0],
            lot[1]);
        if (lot[2] == null) continue;
        jdbc.update(
            "INSERT INTO auction_attempts (id, shipment_lot_id, auction_date, attempt_no, attempt_status, created_at, updated_at) VALUES (?, ?, DATE '2026-10-05', 1, 'SOLD', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
            lot[0],
            lot[0]);
        jdbc.update(
            "INSERT INTO auction_result_lines (id, auction_attempt_id, auction_date, quantity, unit_price, amount, inspection_status, created_at, updated_at) VALUES (?, ?, DATE '2026-10-05', 10, 0, 0, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
            lot[0],
            lot[0],
            lot[2]);
      }
      var lotsBefore = snapshot(jdbc, "auction_shipment_lots");
      var linesBefore = snapshot(jdbc, "auction_result_lines");

      var upgrade = Flyway.configure().dataSource(source).target("56").load();
      assertThat(upgrade.migrate().migrationsExecuted).isEqualTo(1);

      assertThat(
              jdbc.queryForList(
                  """
                  SELECT lot_id || ':' || coalesce(result_line_id::text, '-') || ':'
                         || review_type || ':' || status || ':' || coalesce(resolution, '-')
                    FROM auction_lot_review_items ORDER BY lot_id, id
                  """,
                  String.class))
          .containsExactly(
              "901:901:INFERRED_RETURN:RESOLVED:MIGRATION",
              "902:902:INFERRED_RETURN:RESOLVED:MIGRATION",
              "903:903:INFERRED_RETURN:OPEN:-",
              "904:-:INFERRED_RETURN:OPEN:-",
              "905:905:RESULT_INSPECTION:OPEN:-",
              "906:-:MANUAL_REVIEW:OPEN:-",
              "907:-:QUANTITY_MISMATCH:OPEN:-");
      assertThat(snapshot(jdbc, "auction_shipment_lots")).isEqualTo(lotsBefore);
      assertThat(snapshot(jdbc, "auction_result_lines")).isEqualTo(linesBefore);
      // Entity ids come after the backfilled ones in the pooled sequence.
      long nextId =
          jdbc.queryForObject("SELECT nextval('auction_lot_review_items_id_seq')", Long.class);
      assertThat(nextId - 49)
          .isGreaterThan(
              jdbc.queryForObject("SELECT max(id) FROM auction_lot_review_items", Long.class));
      assertThat(upgrade.migrate().migrationsExecuted).isZero();
      upgrade.validate();
    } finally {
      admin.execute("DROP DATABASE " + database + " WITH (FORCE)");
    }
  }

  private static String snapshot(JdbcTemplate jdbc, String table) {
    return jdbc.queryForObject(
        "SELECT string_agg(to_jsonb(r)::text, ',' ORDER BY id) FROM " + table + " r",
        String.class);
  }
}
