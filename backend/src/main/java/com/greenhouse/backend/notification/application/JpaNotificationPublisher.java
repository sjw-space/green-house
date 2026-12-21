package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import java.time.Clock;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@RequiredArgsConstructor
class JpaNotificationPublisher implements NotificationPublisher {

  private final NotificationTypeRegistry types;
  private final NotificationEventRepository events;
  private final NotificationTargets targets;
  private final PushDeliveryQueue pushes;
  private final Clock clock;

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void publish(NotificationDraft draft) {
    var type = draft.type();
    types.requireRegistered(type);
    var now = TimeConfig.utcNow(clock);
    boolean inserted =
        events.insertIfAbsent(
                type.code(),
                type.severity().name(),
                type.audience().role(),
                draft.recipient(),
                draft.source().kind().name(),
                draft.source().name(),
                draft.groupKey(),
                now)
            == 1;
    // The row lock orders concurrent producers of one group until their transactions end.
    var event =
        events
            .findByGroupKeyForUpdate(draft.groupKey())
            .orElseThrow(() -> new IllegalStateException("notification group vanished"));
    if (!event.getType().equals(type.code()))
      throw new IllegalArgumentException(
          "notification group key " + draft.groupKey() + " belongs to " + event.getType());
    if (inserted) {
      event.start(draft.counts(), draft.attributes());
    } else {
      event.accumulate(draft.counts(), now);
    }
    targets.add(event, draft.targets());
    pushes.enqueue(event);
    log.info(
        "event=NOTIFICATION_PUBLISHED notificationId={} type={} groupKey={} occurrence={}",
        event.getId(),
        type,
        draft.groupKey(),
        event.getOccurrenceCount());
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void supplement(NotificationDraft draft) {
    types.requireRegistered(draft.type());
    var found = events.findByGroupKeyForUpdate(draft.groupKey());
    if (found.isEmpty()) return;
    var event = found.get();
    if (!event.getType().equals(draft.type().code()))
      throw new IllegalArgumentException(
          "notification group key " + draft.groupKey() + " belongs to " + event.getType());
    event.supplement(draft.counts());
    targets.add(event, draft.targets());
    log.info(
        "event=NOTIFICATION_SUPPLEMENTED notificationId={} type={} groupKey={}",
        event.getId(),
        draft.type(),
        draft.groupKey());
  }
}
