package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.api.NotificationSource;
import com.greenhouse.backend.notification.api.NotificationType;
import com.greenhouse.backend.notification.repository.PushDeliveryRepository;
import com.greenhouse.backend.notification.repository.PushDue;
import com.greenhouse.backend.notification.repository.PushMutedTypeRepository;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Tag("work-e2e")
@TestPropertySource(
    properties = {
      "notification.push.vapid-public-key="
          + "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
      "notification.push.vapid-private-key=yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
      "notification.push.vapid-subject=mailto:ops@example.invalid",
      // Nothing may be posted to a push service from this test.
      "notification.push.delivery.enabled=false"
    })
class PushPostgresE2ETest extends WorkE2ETestBase {

  @Autowired NotificationPublisher publisher;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired JdbcTemplate jdbc;
  @Autowired PostgresE2eReset reset;
  @Autowired PushMutedTypeRepository muted;
  @Autowired PushDeliveryRepository deliveries;

  @Test
  void concurrentOccurrencesQueueOnePendingPushPerDevice() throws Exception {
    reset.reset();
    long admin = subscription("a", "ADMIN");
    long otherAdmin = subscription("b", "ADMIN");
    subscription("c", "WORKER");
    int producers = 8;
    var start = new CountDownLatch(1);
    var pool = Executors.newFixedThreadPool(producers);
    try {
      var done = new ArrayList<Future<?>>();
      for (int i = 0; i < producers; i++) {
        done.add(
            pool.submit(
                () -> {
                  start.await();
                  new TransactionTemplate(transactionManager)
                      .executeWithoutResult(status -> publisher.publish(draft("concurrent")));
                  return null;
                }));
      }
      start.countDown();
      for (var future : done) future.get(1, TimeUnit.MINUTES);
    } finally {
      pool.shutdownNow();
    }

    assertThat(
            jdbc.queryForList(
                "SELECT subscription_id FROM push_deliveries WHERE status = 'PENDING'"
                    + " ORDER BY subscription_id",
                Long.class))
        .containsExactly(admin, otherAdmin);
  }

  @Test
  void theSchemaKeepsOnePendingDeliveryAndCascades() {
    reset.reset();
    long device = subscription("a", "ADMIN");
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> publisher.publish(draft("checked")));
    long event =
        jdbc.queryForObject(
            "SELECT id FROM notification_events WHERE group_key = 'window:checked'", Long.class);

    assertThatThrownBy(
            () ->
                jdbc.update(
                    "INSERT INTO push_deliveries"
                        + " (event_id, subscription_id, status, not_before, created_at)"
                        + " VALUES (?, ?, 'PENDING', now(), now())",
                    event,
                    device))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(
            () ->
                jdbc.update("UPDATE push_deliveries SET status = 'SENT' WHERE event_id = ?", event))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(() -> subscription("a", "ADMIN"))
        .isInstanceOf(DataIntegrityViolationException.class);

    jdbc.update(
        "UPDATE push_deliveries SET status = 'SENT', finished_at = now() WHERE event_id = ?",
        event);
    // A finished delivery no longer blocks a new pending one.
    jdbc.update(
        "INSERT INTO push_deliveries (event_id, subscription_id, status, not_before, created_at)"
            + " VALUES (?, ?, 'PENDING', now(), now())",
        event,
        device);

    jdbc.update("DELETE FROM push_subscriptions WHERE id = ?", device);
    assertThat(jdbc.queryForObject("SELECT count(*) FROM push_deliveries", Long.class)).isZero();
    long again = subscription("a", "ADMIN");
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> publisher.publish(draft("checked")));
    assertThat(jdbc.queryForObject("SELECT count(*) FROM push_deliveries", Long.class)).isOne();
    jdbc.update("DELETE FROM notification_events WHERE id = ?", event);
    assertThat(jdbc.queryForObject("SELECT count(*) FROM push_deliveries", Long.class)).isZero();
    assertThat(again).isPositive();
  }

  @Test
  void dueDeliveriesCarryTheSubscribersMutedTypes() {
    reset.reset();
    subscription("a", "ADMIN");
    subscription("b", "ADMIN");
    var tx = new TransactionTemplate(transactionManager);
    tx.executeWithoutResult(
        status -> {
          muted.mute("user-a", NotificationType.AUCTION_WINDOW_EXPIRED.name(), LocalDateTime.now());
          muted.mute("user-a", NotificationType.AUCTION_WINDOW_EXPIRED.name(), LocalDateTime.now());
          muted.mute(
              "user-b",
              NotificationType.AUCTION_ROUND_FAILURE_INFERRED.name(),
              LocalDateTime.now());
          publisher.publish(draft("muted"));
        });
    assertThat(muted.findTypesOf("user-a"))
        .containsExactly(NotificationType.AUCTION_WINDOW_EXPIRED);

    var due =
        tx.execute(
            status ->
                deliveries.findDue(LocalDateTime.now().plusMinutes(1), PageRequest.ofSize(10)));
    assertThat(due)
        .extracting(d -> d.subscription().getUsername(), PushDue::muted)
        .containsExactlyInAnyOrder(tuple("user-a", true), tuple("user-b", false));
  }

  private long subscription(String id, String role) {
    return jdbc.queryForObject(
        "INSERT INTO push_subscriptions"
            + " (username, role, endpoint, p256dh, auth, created_at, updated_at)"
            + " VALUES (?, ?, ?, 'key', 'auth', now(), now()) RETURNING id",
        Long.class,
        "user-" + id,
        role,
        "https://fcm.googleapis.com/fcm/send/" + id);
  }

  private static NotificationDraft draft(String key) {
    return new NotificationDraft(
        NotificationType.AUCTION_WINDOW_EXPIRED,
        NotificationSource.systemJob("test"),
        null,
        "window:" + key,
        Map.of("lots", 1L),
        Map.of());
  }
}
