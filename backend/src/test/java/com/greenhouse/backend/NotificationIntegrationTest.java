package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.api.NotificationSource;
import com.greenhouse.backend.notification.api.NotificationSubject;
import com.greenhouse.backend.notification.api.NotificationType;
import com.greenhouse.backend.notification.application.NotificationRetentionService;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import com.greenhouse.backend.notification.repository.NotificationReadRepository;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

class NotificationIntegrationTest extends AbstractBackendIntegrationTest {

  private static final RequestPostProcessor ADMIN = user("admin").roles("ADMIN");
  private static final RequestPostProcessor OTHER_ADMIN = user("owner").roles("ADMIN");
  private static final RequestPostProcessor WORKER = user("worker").roles("WORKER");

  @Autowired NotificationPublisher publisher;
  @Autowired NotificationEventRepository events;
  @Autowired NotificationReadRepository reads;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired NotificationRetentionService retention;
  @Autowired JdbcTemplate jdbc;

  @BeforeEach
  void clearNotifications() {
    reads.deleteAllInBatch();
    events.deleteAllInBatch();
  }

  @Test
  void publishingRequiresTheCallersTransaction() {
    assertThatThrownBy(() -> publisher.publish(arrived("1:2026-12-20", 1)))
        .isInstanceOf(IllegalTransactionStateException.class);
    assertThat(events.count()).isZero();
  }

  @Test
  void aRolledBackBusinessChangeLeavesNoNotification() {
    var template = new TransactionTemplate(transactionManager);
    template.executeWithoutResult(
        status -> {
          publisher.publish(arrived("1:2026-12-20", 2));
          status.setRollbackOnly();
        });
    assertThat(events.count()).isZero();
  }

  @Test
  void accumulatingDraftsMergeIntoOneNotificationThatBecomesUnreadAgain() throws Exception {
    publish(arrived("1:2026-12-20", 2));
    long id = events.findAll().getFirst().getId();
    mockMvc
        .perform(post("/api/notifications/" + id + "/read").with(ADMIN))
        .andExpect(status().isOk());
    mockMvc
        .perform(get("/api/notifications/summary").with(ADMIN))
        .andExpect(jsonPath("$.data.unreadCount").value(0));

    publish(arrived("1:2026-12-20", 3));

    assertThat(events.count()).isEqualTo(1);
    mockMvc
        .perform(get("/api/notifications").with(ADMIN))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.totalElements").value(1))
        .andExpect(jsonPath("$.data.content[0].type").value("AUCTION_RESULT_ARRIVED"))
        .andExpect(jsonPath("$.data.content[0].severity").value("INFO"))
        .andExpect(jsonPath("$.data.content[0].sourceKind").value("SYSTEM_JOB"))
        .andExpect(jsonPath("$.data.content[0].subject.kind").value("AUCTION_RESULT_DAY"))
        .andExpect(jsonPath("$.data.content[0].subject.ref").value("1:2026-12-20"))
        .andExpect(jsonPath("$.data.content[0].counts.results").value(5))
        .andExpect(jsonPath("$.data.content[0].attributes.auctionHouseId").value("1"))
        .andExpect(jsonPath("$.data.content[0].occurrenceCount").value(2))
        .andExpect(jsonPath("$.data.content[0].read").value(false));
  }

  @Test
  void onceDraftsKeepTheFirstNotification() {
    publish(held("doc-1"));
    publish(held("doc-1"));

    var stored = events.findAll();
    assertThat(stored).hasSize(1);
    assertThat(stored.getFirst().getOccurrenceCount()).isEqualTo(1);
  }

  @Test
  void aGroupKeyBelongsToOneType() {
    publish(held("doc-1"));
    var conflicting =
        new NotificationDraft(
            NotificationType.AUCTION_WINDOW_EXPIRED,
            NotificationSource.systemJob("test"),
            null,
            "fax-result-held:doc-1",
            Map.of(),
            Map.of());
    assertThatThrownBy(() -> publish(conflicting)).isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void readMarksBelongToEachUserAndOnlyTheReceivingRoleSeesNotifications() throws Exception {
    publish(arrived("1:2026-12-20", 1));
    long id = events.findAll().getFirst().getId();

    mockMvc
        .perform(post("/api/notifications/" + id + "/read").with(ADMIN))
        .andExpect(status().isOk());
    mockMvc
        .perform(post("/api/notifications/" + id + "/read").with(ADMIN))
        .andExpect(status().isOk());

    mockMvc
        .perform(get("/api/notifications/summary").with(OTHER_ADMIN))
        .andExpect(jsonPath("$.data.unreadCount").value(1))
        .andExpect(jsonPath("$.data.latestId").value(id));
    mockMvc
        .perform(get("/api/notifications/summary").with(WORKER))
        .andExpect(jsonPath("$.data.unreadCount").value(0))
        .andExpect(jsonPath("$.data.latestId").doesNotExist());
    mockMvc
        .perform(get("/api/notifications").with(WORKER))
        .andExpect(jsonPath("$.data.totalElements").value(0));
    mockMvc
        .perform(post("/api/notifications/" + id + "/read").with(WORKER))
        .andExpect(status().isNotFound());
  }

  @Test
  void readAllStopsAtTheNewestNotificationTheUserCouldHaveSeen() throws Exception {
    publish(arrived("1:2026-12-20", 1));
    publish(held("doc-1"));
    long seen = events.findAll().stream().mapToLong(e -> e.getId()).max().orElseThrow();
    publish(held("doc-2"));

    mockMvc
        .perform(
            post("/api/notifications/read-all")
                .with(ADMIN)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"upToId\":" + seen + "}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.unreadCount").value(1));
    mockMvc
        .perform(get("/api/notifications").param("unreadOnly", "true").with(ADMIN))
        .andExpect(jsonPath("$.data.totalElements").value(1))
        .andExpect(jsonPath("$.data.content[0].attributes.documentId").value("doc-2"));

    // A merge after reading everything makes that notification unread again.
    publish(arrived("1:2026-12-20", 1));
    mockMvc
        .perform(
            post("/api/notifications/read-all")
                .with(ADMIN)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"upToId\":" + seen + "}"))
        .andExpect(jsonPath("$.data.unreadCount").value(1));
  }

  @Test
  void retentionDeletesNotificationsWhoseLastOccurrenceIsTooOld() throws Exception {
    publish(held("old"));
    publish(held("recent"));
    long old =
        events.findAll().stream()
            .filter(e -> e.getGroupKey().endsWith("old"))
            .findFirst()
            .orElseThrow()
            .getId();
    mockMvc
        .perform(post("/api/notifications/" + old + "/read").with(ADMIN))
        .andExpect(status().isOk());
    jdbc.update(
        "UPDATE notification_events SET first_occurred_at = first_occurred_at - INTERVAL '91' DAY,"
            + " last_occurred_at = last_occurred_at - INTERVAL '91' DAY WHERE id = ?",
        old);

    assertThat(retention.deleteExpired()).isEqualTo(1);
    assertThat(retention.deleteExpired()).isZero();
    assertThat(events.findAll())
        .extracting(e -> e.getGroupKey())
        .containsExactly("fax-result-held:recent");
    assertThat(reads.count()).isZero();
  }

  @Test
  void rejectsInvalidPagesAndReadAllRequests() throws Exception {
    mockMvc
        .perform(get("/api/notifications").param("size", "101").with(ADMIN))
        .andExpect(status().isBadRequest());
    mockMvc
        .perform(
            post("/api/notifications/read-all")
                .with(ADMIN)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isBadRequest());
  }

  private void publish(NotificationDraft draft) {
    new TransactionTemplate(transactionManager).executeWithoutResult(s -> publisher.publish(draft));
  }

  private static NotificationDraft arrived(String ref, long results) {
    return new NotificationDraft(
        NotificationType.AUCTION_RESULT_ARRIVED,
        NotificationSource.systemJob("fax-result-import"),
        new NotificationSubject("AUCTION_RESULT_DAY", ref),
        "auction-result-arrived:" + ref,
        Map.of("results", results),
        Map.of("auctionHouseId", ref.substring(0, ref.indexOf(':'))));
  }

  private static NotificationDraft held(String documentId) {
    return new NotificationDraft(
        NotificationType.FAX_RESULT_HELD,
        NotificationSource.systemJob("fax-result-import"),
        new NotificationSubject("FAX_DOCUMENT", documentId),
        "fax-result-held:" + documentId,
        Map.of(),
        Map.of("documentId", documentId));
  }
}
