package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.api.NotificationSeverity;
import com.greenhouse.backend.notification.application.port.out.AccountDirectory;
import com.greenhouse.backend.notification.application.port.out.PushGateway;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushOptions;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushResult;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushTarget;
import com.greenhouse.backend.notification.domain.PushDeliveryStatus;
import com.greenhouse.backend.notification.domain.PushSubscriptionEntity;
import com.greenhouse.backend.notification.repository.PushDeliveryRepository;
import com.greenhouse.backend.notification.repository.PushDue;
import com.greenhouse.backend.notification.repository.PushSubscriptionRepository;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Sends queued pushes. A batch is read in one transaction, each push is sent with no transaction
 * open and its outcome recorded in its own (see {@link PushDeliveryRecorder}), so a slow push
 * service never holds a connection or a lock. A crash between sending and recording resends.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PushDeliveryService {

  static final int BATCH = 50;
  static final Duration TTL = Duration.ofDays(1);

  private final PushDeliveryRepository deliveries;
  private final PushSubscriptionRepository subscriptions;
  private final PushDeliveryRecorder recorder;
  private final PushGateway gateway;
  private final AccountDirectory accounts;
  private final NotificationTargets targets;
  private final Clock clock;

  @Transactional(readOnly = true)
  public List<PushDue> due() {
    return deliveries.findDue(TimeConfig.utcNow(clock), PageRequest.ofSize(BATCH));
  }

  /**
   * Sends one due delivery and records the outcome. Returns the push service's outcome, or null
   * when nothing was sent: the subscriber had read the notification or muted its type, or the
   * subscriber's account was removed or lost the role, which also drops the subscription.
   */
  public PushResult.Outcome deliver(PushDue due) {
    var subscription = due.subscription();
    if (!accounts.holds(subscription.getUsername(), subscription.getRole())) {
      log.info(
          "event=PUSH_SUBSCRIPTION_DROPPED subscriptionId={} username={} reason=account",
          subscription.getId(),
          subscription.getUsername());
      recorder.forget(subscription.getId());
      return null;
    }
    if (due.alreadyRead() || due.muted()) {
      recorder.finish(due.deliveryId(), PushDeliveryStatus.SKIPPED, 0, null);
      return null;
    }
    var event = due.event();
    var urgency = event.getSeverity() == NotificationSeverity.INFO ? "normal" : "high";
    var result =
        send(
            subscription,
            PushPayloads.notification(event, targets.single(List.of(event)).get(event.getId())),
            new PushOptions(TTL, urgency, "n" + event.getId()));
    switch (result.outcome()) {
      case DELIVERED -> recorder.finish(due.deliveryId(), PushDeliveryStatus.SENT, 1, null);
      case GONE -> recorder.forget(subscription.getId());
      case REJECTED ->
          recorder.finish(due.deliveryId(), PushDeliveryStatus.FAILED, 1, result.detail());
      case RETRY -> recorder.retry(due, result.detail());
    }
    return result.outcome();
  }

  /** Sends a test push to every subscription of the user right away; returns how many took it. */
  public int sendTest(String username) {
    int delivered = 0;
    for (var subscription : subscriptions.findByUsernameOrderById(username)) {
      var options = new PushOptions(Duration.ofMinutes(5), "high", "test");
      var result = send(subscription, PushPayloads.test(), options);
      if (result.outcome() == PushResult.Outcome.DELIVERED) delivered++;
      if (result.outcome() == PushResult.Outcome.GONE) recorder.forget(subscription.getId());
    }
    return delivered;
  }

  private PushResult send(
      PushSubscriptionEntity subscription, byte[] payload, PushOptions options) {
    var target =
        new PushTarget(
            subscription.getEndpoint(), subscription.getP256dh(), subscription.getAuth());
    var result = gateway.send(target, payload, options);
    log.info(
        "event=PUSH_SENT subscriptionId={} username={} outcome={} detail={}",
        subscription.getId(),
        subscription.getUsername(),
        result.outcome(),
        result.detail());
    return result;
  }
}
