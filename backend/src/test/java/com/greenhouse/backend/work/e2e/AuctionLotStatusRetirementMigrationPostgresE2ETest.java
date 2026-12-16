package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import java.util.function.Consumer;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

@Tag("work-e2e")
@IsolatedPostgresContext
class AuctionLotStatusRetirementMigrationPostgresE2ETest extends WorkE2ETestBase {

  private static final String LOT =
      "INSERT INTO auction_shipment_lots (id, shipment_id, item_name, variety_name, shipped_quantity, sold_quantity, waiting_quantity, returned_quantity, current_status, return_confirmed_date, version, created_at, updated_at) VALUES (?, 900, '난', '품종', 10, ?, ?, ?, ?, ?::date, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)";

  @Test
  void separatesConfirmedFromInferredReturnsAndEnforcesTheLedger() {
    inDatabaseAtV56(
        jdbc -> {
          // A return confirmed on the old sales screen: arrival date from its last return change.
          jdbc.update(LOT, 901, 0, 0, 10, "RETURNED", null);
          jdbc.update(
              "INSERT INTO auction_attempts (id, shipment_lot_id, auction_date, attempt_no, attempt_status, created_at, updated_at) VALUES (901, 901, DATE '2026-10-05', 1, 'RETURN_INFERRED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
          // 16:00 UTC is the next farm day.
          jdbc.update(
              "INSERT INTO auction_lot_status_history (id, changed_at, new_status, previous_status, reason, shipment_lot_id) VALUES (901, TIMESTAMP '2026-10-07 16:00:00', 'RETURNED', 'RETURN_INFERRED', '판매 관리 화면에서 반환 확인', 901)");
          // An inferred return that nobody confirmed goes back to the remainder.
          jdbc.update(LOT, 902, 4, 0, 6, "RETURN_INFERRED", null);
          // Already confirmed returns and untouched lots stay as they are.
          jdbc.update(LOT, 903, 0, 5, 5, "PARTIALLY_RETURNED", "2026-10-06");
          jdbc.update(LOT, 904, 10, 0, 0, "SOLD", null);
          // A returned lot without history or rounds falls back to its shipment date.
          jdbc.update(LOT, 905, 0, 0, 10, "RETURNED", null);

          var upgrade = Flyway.configure().dataSource(jdbc.getDataSource()).target("57").load();
          assertThat(upgrade.migrate().migrationsExecuted).isEqualTo(1);

          assertThat(
                  jdbc.queryForList(
                      """
                      SELECT id || ':' || sold_quantity || '/' || waiting_quantity || '/'
                             || returned_quantity || '/' || inferred_return_quantity || ':'
                             || coalesce(return_confirmed_date::text, '-') || ':' || current_status
                        FROM auction_shipment_lots ORDER BY id
                      """,
                      String.class))
              .containsExactly(
                  "901:0/0/10/0:2026-10-08:RETURNED",
                  "902:4/6/0/6:-:RETURN_INFERRED",
                  "903:0/5/5/0:2026-10-06:PARTIALLY_RETURNED",
                  "904:10/0/0/0:-:SOLD",
                  "905:0/0/10/0:2026-10-04:RETURNED");

          assertThatThrownBy(
                  () ->
                      jdbc.update(
                          "UPDATE auction_shipment_lots SET sold_quantity = 9 WHERE id = 904"))
              .isInstanceOf(DataIntegrityViolationException.class)
              .hasMessageContaining("ck_auction_shipment_lot_quantities");
          // New rows no longer carry a status.
          jdbc.update(LOT, 906, 0, 10, 0, null, null);
          jdbc.update(
              "INSERT INTO auction_lot_status_history (id, changed_at, reason, shipment_lot_id) VALUES (906, CURRENT_TIMESTAMP, '수량 보정', 906)");
          assertThat(upgrade.migrate().migrationsExecuted).isZero();
          upgrade.validate();

          // V58 drops the lot status column; status history keeps its values.
          var drop = Flyway.configure().dataSource(jdbc.getDataSource()).target("58").load();
          assertThat(drop.migrate().migrationsExecuted).isEqualTo(1);
          assertThat(
                  jdbc.queryForObject(
                      "SELECT count(*) FROM information_schema.columns WHERE table_name = 'auction_shipment_lots' AND column_name = 'current_status'",
                      Integer.class))
              .isZero();
          assertThat(
                  jdbc.queryForObject(
                      "SELECT new_status FROM auction_lot_status_history WHERE id = 901",
                      String.class))
              .isEqualTo("RETURNED");
        });
  }

  @Test
  void refusesToMigrateALedgerThatDoesNotBalance() {
    inDatabaseAtV56(
        jdbc -> {
          jdbc.update(LOT, 901, 8, 8, 0, "QUANTITY_MISMATCH", null);

          var upgrade = Flyway.configure().dataSource(jdbc.getDataSource()).target("57").load();
          assertThatThrownBy(upgrade::migrate).hasStackTraceContaining("do not balance");
          assertThat(
                  jdbc.queryForObject(
                      "SELECT sold_quantity FROM auction_shipment_lots WHERE id = 901",
                      Integer.class))
              .isEqualTo(8);
        });
  }

  private static void inDatabaseAtV56(Consumer<JdbcTemplate> body) {
    String database = "auction_status_" + UUID.randomUUID().toString().replace("-", "");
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
      Flyway.configure().dataSource(source).target("56").load().migrate();
      var jdbc = new JdbcTemplate(source);
      jdbc.execute(
          "INSERT INTO business_partners (id, name, partner_type, created_at, updated_at) VALUES (900, '경매장', 'AUCTION_HOUSE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
      jdbc.execute(
          "INSERT INTO auction_shipments (id, shipment_date, auction_house_id, status, created_at, updated_at) VALUES (900, DATE '2026-10-04', 900, 'SHIPPED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
      body.accept(jdbc);
    } finally {
      admin.execute("DROP DATABASE " + database + " WITH (FORCE)");
    }
  }
}
