package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.api.NotificationSource;
import com.greenhouse.backend.sales.auction.application.AuctionNotificationTypes;
import java.util.ArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Tag("work-e2e")
class NotificationPostgresE2ETest extends WorkE2ETestBase {

  @Autowired NotificationPublisher publisher;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired JdbcTemplate jdbc;
  @Autowired PostgresE2eReset reset;

  @Test
  void concurrentDraftsOfOneGroupNeverLoseACount() throws Exception {
    reset.reset();
    int producers = 8;
    var start = new CountDownLatch(1);
    var pool = Executors.newFixedThreadPool(producers);
    try {
      var done = new ArrayList<Future<?>>();
      for (int i = 0; i < producers; i++) {
        String own = "7:" + i;
        done.add(
            pool.submit(
                () -> {
                  start.await();
                  new TransactionTemplate(transactionManager)
                      .executeWithoutResult(
                          status -> publisher.publish(draft("concurrent", 1, "7:shared", own)));
                  return null;
                }));
      }
      start.countDown();
      for (var future : done) future.get(1, TimeUnit.MINUTES);
    } finally {
      pool.shutdownNow();
    }

    var row =
        jdbc.queryForMap(
            "SELECT counts ->> 'lots' AS lots, occurrence_count, count(*) OVER () AS total"
                + " FROM notification_events WHERE group_key = 'auction-window-expired:concurrent'");
    assertThat(row.get("total")).isEqualTo(1L);
    assertThat(row.get("lots")).isEqualTo(String.valueOf(producers));
    assertThat(row.get("occurrence_count")).isEqualTo(producers);
    // Targets merge into a union: the shared one once, each producer's own once.
    var targets =
        jdbc.queryForMap(
            """
            SELECT e.target_count, count(t.ref) AS stored, count(DISTINCT t.ref) AS distinct_refs
            FROM notification_events e JOIN notification_targets t ON t.notification_id = e.id
            WHERE e.group_key = 'auction-window-expired:concurrent' GROUP BY e.target_count
            """);
    assertThat(targets.get("target_count")).isEqualTo(producers + 1);
    assertThat(targets.get("stored")).isEqualTo((long) producers + 1);
    assertThat(targets.get("distinct_refs")).isEqualTo((long) producers + 1);
  }

  @Test
  void theSchemaRejectsInconsistentRows() {
    reset.reset();
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> publisher.publish(draft("checked", 2)));
    long id =
        jdbc.queryForObject(
            "SELECT id FROM notification_events WHERE group_key = 'auction-window-expired:checked'",
            Long.class);

    assertThatThrownBy(
            () ->
                jdbc.update("UPDATE notification_events SET occurrence_count = 0 WHERE id = ?", id))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(
            () -> jdbc.update("UPDATE notification_events SET target_count = 201 WHERE id = ?", id))
        .isInstanceOf(DataIntegrityViolationException.class);
    // Exactly one of a role and a person receives it.
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "UPDATE notification_events SET recipient_username = 'admin' WHERE id = ?", id))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "UPDATE notification_events SET recipient_role = NULL WHERE id = ?", id))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "INSERT INTO notification_reads (event_id, username, read_occurrence, read_at)"
                        + " VALUES (?, 'admin', 0, now())",
                    id))
        .isInstanceOf(DataIntegrityViolationException.class);

    jdbc.update(
        "INSERT INTO notification_reads (event_id, username, read_occurrence, read_at)"
            + " VALUES (?, 'admin', 1, now())",
        id);
    jdbc.update("DELETE FROM notification_events WHERE id = ?", id);
    assertThat(jdbc.queryForObject("SELECT count(*) FROM notification_reads", Long.class)).isZero();
  }

  private static NotificationDraft draft(String key, long lots, String... reviewItems) {
    var draft =
        NotificationDraft.of(
                AuctionNotificationTypes.WINDOW_EXPIRED, NotificationSource.systemJob("test"))
            .scope(key)
            .count("lots", lots)
            .attribute("businessDate", "2026-12-20");
    for (String ref : reviewItems) draft.target(AuctionNotificationTypes.REVIEW_ITEM, ref);
    return draft.build();
  }
}
