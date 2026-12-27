package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.domain.PushDeliveryStatus;
import com.greenhouse.backend.notification.repository.PushDeliveryRepository;
import com.greenhouse.backend.notification.repository.PushDue;
import com.greenhouse.backend.notification.repository.PushSubscriptionRepository;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Records push outcomes, each in its own transaction after the push service answered. */
@Component
@RequiredArgsConstructor
class PushDeliveryRecorder {

  static final int MAX_ATTEMPTS = 5;
  static final Duration MAX_AGE = Duration.ofDays(1);
  private static final List<Duration> BACKOFF =
      List.of(
          Duration.ofMinutes(1),
          Duration.ofMinutes(5),
          Duration.ofMinutes(15),
          Duration.ofHours(1));

  private final PushDeliveryRepository deliveries;
  private final PushSubscriptionRepository subscriptions;
  private final Clock clock;

  @Transactional
  public void finish(long deliveryId, PushDeliveryStatus status, int attempted, String error) {
    deliveries.finish(deliveryId, status, attempted, TimeConfig.utcNow(clock), truncate(error));
  }

  /** Backs off, or gives up after {@link #MAX_ATTEMPTS} or a day since the delivery was queued. */
  @Transactional
  public void retry(PushDue due, String error) {
    var now = TimeConfig.utcNow(clock);
    int attempts = due.attempts() + 1;
    if (attempts >= MAX_ATTEMPTS || !due.createdAt().plus(MAX_AGE).isAfter(now)) {
      deliveries.finish(due.deliveryId(), PushDeliveryStatus.FAILED, 1, now, truncate(error));
      return;
    }
    var wait = BACKOFF.get(Math.min(attempts - 1, BACKOFF.size() - 1));
    deliveries.retryLater(due.deliveryId(), now.plus(wait), truncate(error));
  }

  /** The subscription expired or was removed: drop it with its deliveries. */
  @Transactional
  public void forget(long subscriptionId) {
    deliveries.deleteBySubscription(subscriptionId);
    subscriptions.deleteById(subscriptionId);
  }

  private static String truncate(String error) {
    return error == null || error.length() <= 200 ? error : error.substring(0, 200);
  }
}
