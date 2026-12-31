package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** Slip-only entries and unnamed varieties (V76). */
@Tag("work-e2e")
class VarietyKindPostgresE2ETest extends WorkE2ETestBase {
  @Autowired WorkTestDataSeeder seeder;
  @Autowired VarietyRepository varieties;
  @Autowired JdbcTemplate jdbc;

  @BeforeEach
  void setUp() {
    seeder.reset();
    varieties.saveAndFlush(
        new Variety("VK-" + UUID.randomUUID(), "가속", "저녁놀", null, null, true, null, null));
  }

  @Test
  void choosingTheSameEntryAtOnceRegistersItOnce() throws Exception {
    var results =
        parallel(
            () -> post("/api/varieties/slip-names", "{\"genus\":\"가속\",\"kind\":\"SLIP_MIXED\"}"));
    assertThat(results).allMatch(result -> result.status() == 200);
    assertThat(results.stream().map(result -> result.data().path("id").asLong()).distinct())
        .hasSize(1);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM varieties WHERE kind = 'SLIP_MIXED' AND genus = '가속'",
                Long.class))
        .isEqualTo(1);
  }

  @Test
  void unnamedVarietiesRegisteredAtOnceGetDifferentNumbers() throws Exception {
    var results = parallel(() -> post("/api/varieties", "{\"genus\":\"가속\",\"unnamed\":true}"));
    assertThat(results).allMatch(result -> result.status() == 201);
    assertThat(results.stream().map(result -> result.data().path("name").asText()))
        .doesNotHaveDuplicates()
        .allMatch(name -> name.matches("무명-\\d+"));
  }

  @Test
  void migrationSetsApartNamesThatStandForNoCultivar() {
    String database = "variety_kind_" + UUID.randomUUID().toString().replace("-", "");
    var admin = new JdbcTemplate(source(POSTGRES.getJdbcUrl()));
    admin.execute("CREATE DATABASE " + database);
    var source =
        source(POSTGRES.getJdbcUrl().replace("/" + POSTGRES.getDatabaseName(), "/" + database));
    try {
      Flyway.configure().dataSource(source).target("75").load().migrate();
      var old = new JdbcTemplate(source);
      old.execute(
          """
          INSERT INTO varieties (id, code, genus, name, is_active, created_at, updated_at)
          VALUES (9001, 'K-1', '가속', '무명', false, now(), now()),
                 (9002, 'K-2', '가속', '혼합', true, now(), now()),
                 (9003, 'K-3', '가속', '가속', true, now(), now()),
                 (9004, 'K-4', '가속', '나속', false, now(), now()),
                 (9005, 'K-5', '나속', '무명초', true, now(), now())
          """);

      Flyway.configure().dataSource(source).target("76").load().migrate();

      assertThat(
              old.queryForList(
                  "SELECT id || ' ' || kind || ' ' || name || ' ' || is_active FROM varieties"
                      + " WHERE id >= 9001 ORDER BY id",
                  String.class))
          .containsExactly(
              "9001 SLIP_NAMELESS 무명 true",
              "9002 SLIP_MIXED 혼합 true",
              "9003 SLIP_GENUS 가속 true",
              "9004 NAMED 나속 false",
              "9005 NAMED 무명초 true");
      // The version before this one does not know the column and must still be able to add
      // varieties.
      assertThat(
              old.queryForObject(
                  "INSERT INTO varieties (id, code, genus, name, is_active, created_at, updated_at)"
                      + " VALUES (9006, 'K-6', '나속', '새 품종', true, now(), now()) RETURNING kind",
                  String.class))
          .isEqualTo("NAMED");
      assertThatThrownBy(() -> old.update("UPDATE varieties SET kind = 'OTHER' WHERE id = 9004"))
          .isInstanceOf(DataIntegrityViolationException.class);
    } finally {
      admin.execute("DROP DATABASE " + database + " WITH (FORCE)");
    }
  }

  private static DriverManagerDataSource source(String url) {
    return new DriverManagerDataSource(url, POSTGRES.getUsername(), POSTGRES.getPassword());
  }

  private static List<ApiResult> parallel(Callable<ApiResult> call) throws Exception {
    try (var executor = Executors.newFixedThreadPool(4)) {
      var results = executor.invokeAll(IntStream.range(0, 4).mapToObj(ignored -> call).toList());
      return List.of(
          results.get(0).get(), results.get(1).get(), results.get(2).get(), results.get(3).get());
    }
  }
}
