package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.domain.NotificationEventEntity;
import com.greenhouse.backend.notification.repository.PushDeliveryRepository;
import java.time.Clock;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Queues pushes in the transaction that records a notification occurrence. */
@Component
@RequiredArgsConstructor
class PushDeliveryQueue {

  private final PushDeliveryRepository deliveries;
  private final PushProperties properties;
  private final Clock clock;

  /** Caller holds the notification's row lock. */
  @Transactional(propagation = Propagation.MANDATORY)
  void enqueue(NotificationEventEntity event) {
    if (!properties.enabled()) return;
    deliveries.enqueue(
        event.getId(),
        event.getRecipientRole(),
        event.getRecipientUsername(),
        properties.releaseAt(clock.instant()),
        TimeConfig.utcNow(clock));
  }
}
