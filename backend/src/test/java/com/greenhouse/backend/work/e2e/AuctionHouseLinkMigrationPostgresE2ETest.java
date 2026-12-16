package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.GradeField;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.HouseRule;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.ResultForm;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.VarietyAlias;
import java.util.List;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

@Tag("work-e2e")
@IsolatedPostgresContext
class AuctionHouseLinkMigrationPostgresE2ETest extends WorkE2ETestBase {

  @Test
  void linksExistingResultsToTheAuctionHouseWithTheSameUniqueName() {
    String database = "auction_house_link_" + UUID.randomUUID().toString().replace("-", "");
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
      Flyway.configure().dataSource(source).target("58").load().migrate();
      var jdbc = new JdbcTemplate(source);
      partner(jdbc, 901, "음성", "AUCTION_HOUSE");
      partner(jdbc, 902, "유통(양재)", "AUCTION_HOUSE");
      partner(jdbc, 903, "고양", "AUCTION_HOUSE");
      partner(jdbc, 904, "고양", "AUCTION_HOUSE");
      partner(jdbc, 905, "도매상", "WHOLESALE");
      result(jdbc, "음성", "241-10");
      result(jdbc, "유통(양재)", "A0221-01");
      result(jdbc, "고양", "1-1");
      result(jdbc, "도매상", "1-2");
      result(jdbc, null, "1-3");
      var before = snapshot(jdbc);

      var upgrade = Flyway.configure().dataSource(source).target("59").load();
      assertThat(upgrade.migrate().migrationsExecuted).isEqualTo(1);

      assertThat(
              jdbc.queryForList(
                  """
                  SELECT auction_number || ':' || coalesce(auction_house_id::text, '-')
                    FROM auction_collected_results ORDER BY id
                  """,
                  String.class))
          .containsExactly("241-10:901", "A0221-01:902", "1-1:-", "1-2:-", "1-3:-");
      // Identity, market and observations are untouched; only the house link is added.
      assertThat(snapshot(jdbc)).isEqualTo(before);
      assertThat(upgrade.migrate().migrationsExecuted).isZero();
      upgrade.validate();
    } finally {
      admin.execute("DROP DATABASE " + database + " WITH (FORCE)");
    }
  }

  @Test
  void movesTheConfiguredAtMarketsToTheHousesWithThoseNames() {
    String database = "auction_at_market_" + UUID.randomUUID().toString().replace("-", "");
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
      Flyway.configure().dataSource(source).target("59").load().migrate();
      var jdbc = new JdbcTemplate(source);
      partner(jdbc, 1, "고양", "AUCTION_HOUSE");
      partner(jdbc, 2, "부산", "AUCTION_HOUSE");
      partner(jdbc, 3, "유통(양재)", "AUCTION_HOUSE");
      partner(jdbc, 4, "음성", "AUCTION_HOUSE");
      partner(jdbc, 5, "음성", "AUCTION_HOUSE");
      partner(jdbc, 6, "부산", "WHOLESALE");

      var upgrade = Flyway.configure().dataSource(source).target("60").load();
      assertThat(upgrade.migrate().migrationsExecuted).isEqualTo(1);

      // 음성 is ambiguous here, so it is left for the settings screen.
      assertThat(
              jdbc.queryForList(
                  """
                  SELECT at_market || ':' || auction_house_id FROM auction_house_at_markets
                  ORDER BY auction_house_id
                  """,
                  String.class))
          .containsExactly("GOYANG:1", "BUSAN:2", "YANGJAE:3");
      upgrade.validate();
    } finally {
      admin.execute("DROP DATABASE " + database + " WITH (FORCE)");
    }
  }

  @Test
  void keysEveryMatchingRulesVersionByTheAuctionHouseWithTheMarketName() throws Exception {
    String database = "auction_rule_houses_" + UUID.randomUUID().toString().replace("-", "");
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
      Flyway.configure().dataSource(source).target("60").load().migrate();
      var jdbc = new JdbcTemplate(source);
      partner(jdbc, 4, "음성", "AUCTION_HOUSE");
      // 유통(양재) is ambiguous here, so its rule is dropped until a form is chosen in settings.
      partner(jdbc, 3, "유통(양재)", "AUCTION_HOUSE");
      partner(jdbc, 7, "유통(양재)", "AUCTION_HOUSE");
      jdbc.update(
          """
          INSERT INTO auction_matching_rules (version, rules)
          SELECT 2, jsonb_set(jsonb_set(rules, '{version}', '2'),
                              '{markets,0,ignoredPrintedGrades}', '["특상", "특"]')
            FROM auction_matching_rules WHERE version = 1
          """);

      var upgrade = Flyway.configure().dataSource(source).target("61").load();
      assertThat(upgrade.migrate().migrationsExecuted).isEqualTo(1);

      var mapper = new ObjectMapper();
      for (long version : List.of(1L, 2L)) {
        var rules =
            mapper.readValue(
                jdbc.queryForObject(
                    "SELECT rules::text FROM auction_matching_rules WHERE version = ?",
                    String.class,
                    version),
                AuctionMatchingRules.class);
        assertThat(rules.houseRules())
            .containsExactly(
                new HouseRule(
                    4,
                    ResultForm.EUMSEONG,
                    true,
                    true,
                    true,
                    List.of(GradeField.GRADE, GradeField.MEMO),
                    List.of("특", "특상")));
        assertThat(rules.memoAliases()).hasSize(5).allMatch(alias -> alias.auctionHouseId() == 4);
        assertThat(rules.varietyAliases())
            .contains(new VarietyAlias("기타", "혼합", null), new VarietyAlias("퍼플", "미니퍼플", "카틀레야"))
            .hasSize(5);
        assertThat(rules.maxRounds()).isEqualTo(6);
      }
      assertThat(upgrade.migrate().migrationsExecuted).isZero();
      upgrade.validate();
    } finally {
      admin.execute("DROP DATABASE " + database + " WITH (FORCE)");
    }
  }

  @Test
  void publishesSenderNumbersWithTheFormOfTheLatestRulesOnlyToTheReaderRole() {
    String database = "auction_fax_senders_" + UUID.randomUUID().toString().replace("-", "");
    String login = "fax_sender_login_" + UUID.randomUUID().toString().replace("-", "");
    var admin =
        new JdbcTemplate(
            new DriverManagerDataSource(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));
    admin.execute("CREATE DATABASE " + database);
    admin.execute(
        """
        DO $$ BEGIN
          IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'auction_fax_sender_reader') THEN
            CREATE ROLE auction_fax_sender_reader NOLOGIN;
          END IF;
        END $$
        """);
    admin.execute(
        "CREATE ROLE " + login + " LOGIN PASSWORD 'reader' IN ROLE auction_fax_sender_reader");
    String url = POSTGRES.getJdbcUrl().replace("/" + POSTGRES.getDatabaseName(), "/" + database);
    var source = new DriverManagerDataSource(url, POSTGRES.getUsername(), POSTGRES.getPassword());
    try {
      Flyway.configure().dataSource(source).target("60").load().migrate();
      var jdbc = new JdbcTemplate(source);
      partner(jdbc, 4, "음성", "AUCTION_HOUSE");
      partner(jdbc, 5, "고양", "AUCTION_HOUSE");
      Flyway.configure().dataSource(source).target("61").load().migrate();
      jdbc.update(
          "INSERT INTO auction_house_fax_senders (sender_number, auction_house_id) VALUES (?, ?), (?, ?)",
          "0000000004",
          4,
          "0000000005",
          5);

      var upgrade = Flyway.configure().dataSource(source).target("62").load();
      assertThat(upgrade.migrate().migrationsExecuted).isEqualTo(1);

      var reader = new JdbcTemplate(new DriverManagerDataSource(url, login, "reader"));
      String published =
          """
          SELECT string_agg(concat_ws(':', sender_number, auction_house_id,
                                      coalesce(result_form, '-')), ',' ORDER BY sender_number)
            FROM auction_fax_senders
          """;
      // A house without a form is still published so its faxes are collected for manual review.
      assertThat(reader.queryForObject(published, String.class))
          .isEqualTo("0000000004:4:EUMSEONG,0000000005:5:-");
      assertThatThrownBy(() -> reader.queryForList("SELECT * FROM auction_house_fax_senders"))
          .rootCause()
          .hasMessageContaining("permission denied");

      jdbc.update(
          """
          INSERT INTO auction_matching_rules (version, rules)
          SELECT 2, jsonb_set(jsonb_set(rules, '{version}', '2'), '{houseRules}',
                              rules -> 'houseRules' || jsonb_build_array(
                                jsonb_set(rules -> 'houseRules' -> 0, '{auctionHouseId}', '5')
                                  || '{"form":"YANGJAE"}'))
            FROM auction_matching_rules WHERE version = 1
          """);
      assertThat(reader.queryForObject(published, String.class))
          .isEqualTo("0000000004:4:EUMSEONG,0000000005:5:YANGJAE");
      upgrade.validate();
    } finally {
      admin.execute("DROP DATABASE " + database + " WITH (FORCE)");
      admin.execute("DROP ROLE " + login);
    }
  }

  private static void partner(JdbcTemplate jdbc, long id, String name, String type) {
    jdbc.update(
        """
        INSERT INTO business_partners (id, name, partner_type, created_at, updated_at)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """,
        id,
        name,
        type);
  }

  private static void result(JdbcTemplate jdbc, String market, String number) {
    jdbc.update(
        """
        INSERT INTO auction_collected_results (identity_key, auction_date, market, auction_number)
        VALUES (?, DATE '2026-06-21', ?, ?)
        """,
        "auction:2026-06-21:" + market + ":" + number,
        market,
        number);
  }

  private static String snapshot(JdbcTemplate jdbc) {
    return jdbc.queryForObject(
        """
        SELECT string_agg(concat_ws('|', id, identity_key, auction_date, market, auction_number),
                          ',' ORDER BY id)
          FROM auction_collected_results
        """,
        String.class);
  }
}
