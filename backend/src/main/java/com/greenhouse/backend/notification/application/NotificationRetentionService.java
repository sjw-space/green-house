package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import com.greenhouse.backend.notification.repository.NotificationReadRepository;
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
  private final NotificationEventRepository events;
  private final NotificationReadRepository reads;
  private final Clock clock;

  /** Returns how many notifications were deleted. */
  @Transactional
  public int deleteExpired() {
    var cutoff = TimeConfig.utcNow(clock).minus(RETENTION);
    // The schema cascades read marks, but entity-generated test schemas do not.
    reads.deleteOfEventsLastOccurredBefore(cutoff);
    return events.deleteLastOccurredBefore(cutoff);
  }
}
