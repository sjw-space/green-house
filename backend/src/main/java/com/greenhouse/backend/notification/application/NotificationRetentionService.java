package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import com.greenhouse.backend.notification.repository.NotificationReadRepository;
import com.greenhouse.backend.notification.repository.PushDeliveryRepository;
import java.time.Clock;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Deletes notifications whose last occurrence is older than the retention period. Notifications are
 * not business history; the facts they reported stay with their owning modules.
 */
@Service
@RequiredArgsConstructor
public class NotificationRetentionService {

  public static final Duration RETENTION = Duration.ofDays(90);

  /** Finished push deliveries are only kept for troubleshooting. */
  public static final Duration DELIVERY_RETENTION = Duration.ofDays(7);

  private final NotificationEventRepository events;
  private final NotificationReadRepository reads;
  private final PushDeliveryRepository deliveries;
  private final Clock clock;

  /** Returns how many notifications were deleted. */
  @Transactional
  public int deleteExpired() {
    var now = TimeConfig.utcNow(clock);
    var cutoff = now.minus(RETENTION);
    deliveries.deleteFinishedBefore(now.minus(DELIVERY_RETENTION));
    // The schema cascades read marks and deliveries, but entity-generated test schemas do not.
    deliveries.deleteOfEventsLastOccurredBefore(cutoff);
    reads.deleteOfEventsLastOccurredBefore(cutoff);
    return events.deleteLastOccurredBefore(cutoff);
  }
}
