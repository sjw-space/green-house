package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.json.JsonMapper;
import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.api.NotificationSource;
import com.greenhouse.backend.notification.application.PushDeliveryService;
import com.greenhouse.backend.notification.application.port.out.AccountDirectory;
import com.greenhouse.backend.notification.application.port.out.PushGateway;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushOptions;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushResult;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushResult.Outcome;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushTarget;
import com.greenhouse.backend.notification.domain.PushDeliveryEntity;
import com.greenhouse.backend.notification.domain.PushDeliveryStatus;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import com.greenhouse.backend.notification.repository.NotificationReadRepository;
import com.greenhouse.backend.notification.repository.PushDeliveryRepository;
import com.greenhouse.backend.notification.repository.PushMutedTypeRepository;
import com.greenhouse.backend.notification.repository.PushSubscriptionRepository;
import com.greenhouse.backend.sales.auction.application.AuctionNotificationTypes;
import com.greenhouse.backend.support.TestNotificationTypes;
import java.time.Clock;
import java.time.Instant;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@TestPropertySource(
    properties = {
      // RFC 8291's example key pair; the gateway itself is mocked here.
      "notification.push.vapid-public-key="
          + "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
      "notification.push.vapid-private-key=yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
      "notification.push.vapid-subject=mailto:ops@example.invalid",
      "notification.push.delivery.enabled=false"
    })
class PushIntegrationTest extends AbstractBackendIntegrationTest {

  private static final RequestPostProcessor ADMIN = user("user-a").roles("ADMIN");
  private static final RequestPostProcessor OTHER_ADMIN = user("user-b").roles("ADMIN");
  private static final RequestPostProcessor WORKER = user("user-c").roles("WORKER");
  private static final String P256DH =
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
  private static final String AUTH = "BTBZMqHH6r4Tts7J_aSIgg";
  // 15:00 in the farm time zone, outside quiet hours.
  private static final Instant DAYTIME = Instant.parse("2026-12-20T06:00:00Z");

  @MockitoBean PushGateway gateway;
  // The mock users of these requests are not configured accounts.
  @MockitoBean AccountDirectory accounts;

  @MockitoBean(name = "farmClock")
  Clock clock;

  @Autowired NotificationPublisher publisher;
  @Autowired NotificationEventRepository events;
  @Autowired NotificationReadRepository reads;
  @Autowired PushSubscriptionRepository subscriptions;
  @Autowired PushDeliveryRepository deliveries;
  @Autowired PushMutedTypeRepository muted;
  @Autowired PushDeliveryService delivery;
  @Autowired PlatformTransactionManager transactionManager;

  @BeforeEach
  void reset_() {
    deliveries.deleteAllInBatch();
    subscriptions.deleteAllInBatch();
    muted.deleteAllInBatch();
    reads.deleteAllInBatch();
    events.deleteAllInBatch();
    reset(gateway, accounts);
    when(accounts.holds(any(), any())).thenReturn(true);
    when(clock.instant()).thenReturn(DAYTIME);
    when(gateway.send(any(), any(), any()))
        .thenReturn(new PushResult(Outcome.DELIVERED, "HTTP 201"));
  }

  @Test
  void exposesTheVapidKeyAndValidatesSubscriptions() throws Exception {
    mockMvc
        .perform(get("/api/push/config").with(ADMIN))
        .andExpect(jsonPath("$.data.enabled").value(true))
        .andExpect(jsonPath("$.data.publicKey").value(Matchers.startsWith("BP4z")));

    subscribe(ADMIN, "http://fcm.googleapis.com/fcm/send/a", P256DH, AUTH)
        .andExpect(status().isBadRequest());
    subscribe(ADMIN, "https://push.example.invalid/a", P256DH, AUTH)
        .andExpect(status().isBadRequest());
    subscribe(ADMIN, endpoint("a"), AUTH, AUTH).andExpect(status().isBadRequest());
    subscribe(ADMIN, endpoint("a"), P256DH, "short").andExpect(status().isBadRequest());
    assertThat(subscriptions.count()).isZero();

    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    assertThat(subscriptions.findAll())
        .singleElement()
        .satisfies(
            s -> {
              assertThat(s.getUsername()).isEqualTo("user-a");
              assertThat(s.getRole()).isEqualTo("ADMIN");
            });

    // The same browser signed in as someone else moves to that account.
    subscribe(WORKER, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    assertThat(subscriptions.findAll())
        .singleElement()
        .satisfies(
            s -> {
              assertThat(s.getUsername()).isEqualTo("user-c");
              assertThat(s.getRole()).isEqualTo("WORKER");
            });
  }

  @Test
  void queuesOnePushPerRecipientDeviceAndSendsTheLatestState() throws Exception {
    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(OTHER_ADMIN, endpoint("b"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(WORKER, endpoint("c"), P256DH, AUTH).andExpect(status().isOk());

    publish(arrived(2));
    publish(arrived(3));

    // Workers do not receive auction notifications; repeats reuse the pending delivery.
    assertThat(deliveries.findAll()).hasSize(2);
    var due = delivery.due();
    assertThat(due).hasSize(2);
    due.forEach(delivery::deliver);

    var payload = ArgumentCaptor.forClass(byte[].class);
    var target = ArgumentCaptor.forClass(PushTarget.class);
    var options = ArgumentCaptor.forClass(PushOptions.class);
    verify(gateway, times(2)).send(target.capture(), payload.capture(), options.capture());
    assertThat(target.getAllValues())
        .extracting(PushTarget::endpoint)
        .containsExactlyInAnyOrder(endpoint("a"), endpoint("b"));
    var body = JsonMapper.builder().build().readTree(payload.getValue());
    assertThat(body.get("kind").asText()).isEqualTo("notification");
    assertThat(body.at("/notification/type").asText()).isEqualTo("AUCTION_RESULT_ARRIVED");
    assertThat(body.at("/notification/counts/results").asInt()).isEqualTo(5);
    assertThat(body.at("/notification/occurrenceCount").asInt()).isEqualTo(2);
    long eventId = events.findAll().getFirst().getId();
    assertThat(options.getValue().topic()).isEqualTo("n" + eventId);
    assertThat(options.getValue().urgency()).isEqualTo("normal");
    assertThat(deliveries.findAll())
        .extracting(PushDeliveryEntity::getStatus)
        .containsOnly(PushDeliveryStatus.SENT);

    // A later finding about the same occurrence adds to the counts without another push.
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(s -> publisher.supplement(autoMatched(4, 1)));
    assertThat(delivery.due()).isEmpty();
    assertThat(events.findAll().getFirst().getCounts()).containsEntry("matched", 4L);

    // A later occurrence queues a new push.
    publish(arrived(1));
    assertThat(delivery.due()).hasSize(2);
  }

  @Test
  void holdsPushesDuringQuietHoursAndSkipsWhatWasReadMeanwhile() throws Exception {
    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(OTHER_ADMIN, endpoint("b"), P256DH, AUTH).andExpect(status().isOk());
    // 23:00 farm time.
    when(clock.instant()).thenReturn(Instant.parse("2026-12-20T14:00:00Z"));
    publish(arrived(2));
    assertThat(delivery.due()).isEmpty();

    long id = events.findAll().getFirst().getId();
    mockMvc
        .perform(post("/api/notifications/" + id + "/read").with(ADMIN))
        .andExpect(status().isOk());

    // 07:00 farm time.
    when(clock.instant()).thenReturn(Instant.parse("2026-12-20T22:00:00Z"));
    delivery.due().forEach(delivery::deliver);

    var target = ArgumentCaptor.forClass(PushTarget.class);
    verify(gateway, times(1)).send(target.capture(), any(), any());
    assertThat(target.getValue().endpoint()).isEqualTo(endpoint("b"));
    assertThat(deliveries.findAll())
        .extracting(PushDeliveryEntity::getStatus)
        .containsExactlyInAnyOrder(PushDeliveryStatus.SENT, PushDeliveryStatus.SKIPPED);
  }

  @Test
  void retriesWithBackoffForgetsGoneDevicesAndGivesUp() throws Exception {
    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(OTHER_ADMIN, endpoint("b"), P256DH, AUTH).andExpect(status().isOk());
    when(gateway.send(any(), any(), any()))
        .thenAnswer(
            invocation ->
                ((PushTarget) invocation.getArgument(0)).endpoint().endsWith("a")
                    ? new PushResult(Outcome.RETRY, "HTTP 503")
                    : new PushResult(Outcome.GONE, "HTTP 410"));
    publish(arrived(1));

    delivery.due().forEach(delivery::deliver);

    assertThat(subscriptions.findAll())
        .extracting(s -> s.getEndpoint())
        .containsExactly(endpoint("a"));
    var pending = deliveries.findAll().getFirst();
    assertThat(pending.getStatus()).isEqualTo(PushDeliveryStatus.PENDING);
    assertThat(pending.getAttempts()).isEqualTo(1);
    assertThat(pending.getLastError()).isEqualTo("HTTP 503");
    assertThat(delivery.due()).isEmpty();

    for (int minutes : new int[] {1, 6, 21, 81}) {
      when(clock.instant()).thenReturn(DAYTIME.plusSeconds(minutes * 60L));
      delivery.due().forEach(delivery::deliver);
    }
    var failed = deliveries.findAll().getFirst();
    assertThat(failed.getStatus()).isEqualTo(PushDeliveryStatus.FAILED);
    assertThat(failed.getAttempts()).isEqualTo(5);
    assertThat(failed.getFinishedAt()).isNotNull();
  }

  @Test
  void unsubscribesOnlyTheirOwnBrowserAndSendsTestPushes() throws Exception {
    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    publish(arrived(1));

    unsubscribe(OTHER_ADMIN, endpoint("a")).andExpect(status().isOk());
    assertThat(subscriptions.count()).isEqualTo(1);

    mockMvc
        .perform(post("/api/push/test").with(ADMIN))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.subscriptions").value(1))
        .andExpect(jsonPath("$.data.delivered").value(1));
    var payload = ArgumentCaptor.forClass(byte[].class);
    verify(gateway).send(any(), payload.capture(), any());
    assertThat(new String(payload.getValue())).isEqualTo("{\"kind\":\"test\"}");

    unsubscribe(ADMIN, endpoint("a")).andExpect(status().isOk());
    assertThat(subscriptions.count()).isZero();
    assertThat(deliveries.count()).isZero();
    mockMvc
        .perform(post("/api/push/test").with(ADMIN))
        .andExpect(jsonPath("$.data.subscriptions").value(0));
    verify(gateway, times(1)).send(any(), any(), any());
  }

  @Test
  void aPersonalNotificationIsPushedOnlyToItsRecipientsDevices() throws Exception {
    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(OTHER_ADMIN, endpoint("b"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(WORKER, endpoint("c"), P256DH, AUTH).andExpect(status().isOk());
    publish(
        NotificationDraft.of(TestNotificationTypes.PERSONAL, NotificationSource.systemJob("test"))
            .scope("today")
            .recipient("user-c")
            .count("items", 1)
            .build());

    delivery.due().forEach(delivery::deliver);
    var target = ArgumentCaptor.forClass(PushTarget.class);
    verify(gateway, times(1)).send(target.capture(), any(), any());
    assertThat(target.getValue().endpoint()).isEqualTo(endpoint("c"));
  }

  @Test
  void mutedTypesAreSkippedForThatUserOnly() throws Exception {
    mockMvc
        .perform(get("/api/push/preferences").with(ADMIN))
        .andExpect(status().isOk())
        // Three auction types for the role, plus the test type addressed to people.
        .andExpect(jsonPath("$.data.types.length()").value(4))
        .andExpect(jsonPath("$.data.types[0].type").value("AUCTION_RESULT_ARRIVED"))
        .andExpect(jsonPath("$.data.types[0].enabled").value(true));
    // Workers receive only types addressed to a person.
    mockMvc
        .perform(get("/api/push/preferences").with(WORKER))
        .andExpect(jsonPath("$.data.types.length()").value(1))
        .andExpect(jsonPath("$.data.types[0].type").value("TEST_PERSONAL"));
    preference(WORKER, "AUCTION_RESULT_ARRIVED", false).andExpect(status().isBadRequest());
    preference(ADMIN, "NO_SUCH_TYPE", false).andExpect(status().isBadRequest());

    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(OTHER_ADMIN, endpoint("b"), P256DH, AUTH).andExpect(status().isOk());
    // 23:00 farm time: the push waits, and muting meanwhile still applies.
    when(clock.instant()).thenReturn(Instant.parse("2026-12-20T14:00:00Z"));
    publish(arrived(1));
    preference(ADMIN, "AUCTION_RESULT_ARRIVED", false)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.types[0].enabled").value(false));
    preference(ADMIN, "AUCTION_RESULT_ARRIVED", false).andExpect(status().isOk());
    assertThat(muted.count()).isEqualTo(1);

    when(clock.instant()).thenReturn(Instant.parse("2026-12-20T22:00:00Z"));
    delivery.due().forEach(delivery::deliver);
    var target = ArgumentCaptor.forClass(PushTarget.class);
    verify(gateway, times(1)).send(target.capture(), any(), any());
    assertThat(target.getValue().endpoint()).isEqualTo(endpoint("b"));
    assertThat(deliveries.findAll())
        .extracting(PushDeliveryEntity::getStatus)
        .containsExactlyInAnyOrder(PushDeliveryStatus.SENT, PushDeliveryStatus.SKIPPED);

    preference(ADMIN, "AUCTION_RESULT_ARRIVED", true)
        .andExpect(jsonPath("$.data.types[0].enabled").value(true));
    assertThat(muted.count()).isZero();
    publish(arrived(1));
    delivery.due().forEach(delivery::deliver);
    verify(gateway, times(3)).send(any(), any(), any());
  }

  @Test
  void dropsDevicesOfRemovedAccountsOrRolesInsteadOfSending() throws Exception {
    subscribe(ADMIN, endpoint("a"), P256DH, AUTH).andExpect(status().isOk());
    subscribe(OTHER_ADMIN, endpoint("b"), P256DH, AUTH).andExpect(status().isOk());
    publish(arrived(1));
    when(accounts.holds("user-b", "ADMIN")).thenReturn(false);

    delivery.due().forEach(delivery::deliver);

    var target = ArgumentCaptor.forClass(PushTarget.class);
    verify(gateway, times(1)).send(target.capture(), any(), any());
    assertThat(target.getValue().endpoint()).isEqualTo(endpoint("a"));
    assertThat(subscriptions.findAll())
        .extracting(s -> s.getEndpoint())
        .containsExactly(endpoint("a"));
    assertThat(deliveries.findAll())
        .singleElement()
        .extracting(PushDeliveryEntity::getStatus)
        .isEqualTo(PushDeliveryStatus.SENT);
  }

  @Test
  void nothingIsQueuedWithoutSubscriptions() {
    publish(arrived(1));
    assertThat(deliveries.count()).isZero();
    verify(gateway, never()).send(any(), any(), any());
  }

  private ResultActions subscribe(
      RequestPostProcessor user, String endpoint, String p256dh, String auth) throws Exception {
    return mockMvc.perform(
        put("/api/push/subscriptions")
            .with(user)
            .contentType(MediaType.APPLICATION_JSON)
            .content(
                """
                {"endpoint":"%s","keys":{"p256dh":"%s","auth":"%s"}}
                """
                    .formatted(endpoint, p256dh, auth)));
  }

  private ResultActions preference(RequestPostProcessor user, String type, boolean enabled)
      throws Exception {
    return mockMvc.perform(
        put("/api/push/preferences/" + type)
            .with(user)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"enabled\":%s}".formatted(enabled)));
  }

  private ResultActions unsubscribe(RequestPostProcessor user, String endpoint) throws Exception {
    return mockMvc.perform(
        post("/api/push/subscriptions/remove")
            .with(user)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"endpoint\":\"%s\"}".formatted(endpoint)));
  }

  private static String endpoint(String id) {
    return "https://fcm.googleapis.com/fcm/send/" + id;
  }

  private void publish(NotificationDraft draft) {
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> publisher.publish(draft));
  }

  private static NotificationDraft autoMatched(long matched, long review) {
    return NotificationDraft.of(
            AuctionNotificationTypes.RESULT_ARRIVED,
            NotificationSource.systemJob("fax-result-import"))
        .scope("1:2026-12-20")
        .count("results", 0)
        .count("matched", matched)
        .count("review", review)
        .attribute("auctionHouseId", "1")
        .build();
  }

  private static NotificationDraft arrived(long results) {
    return NotificationDraft.of(
            AuctionNotificationTypes.RESULT_ARRIVED,
            NotificationSource.systemJob("fax-result-import"))
        .target(AuctionNotificationTypes.RESULT_DAY, "1:2026-12-20")
        .scope("1:2026-12-20")
        .count("results", results)
        .count("matched", 0)
        .count("review", 0)
        .attribute("auctionHouseId", "1")
        .build();
  }
}
