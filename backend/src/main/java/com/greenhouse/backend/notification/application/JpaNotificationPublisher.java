package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationGrouping;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.api.NotificationSubject;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import java.time.Clock;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@RequiredArgsConstructor
class JpaNotificationPublisher implements NotificationPublisher {

  private final NotificationEventRepository events;
  private final PushDeliveryQueue pushes;
  private final Clock clock;

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void publish(NotificationDraft draft) {
    var type = draft.type();
    var now = TimeConfig.utcNow(clock);
    var subject = Optional.ofNullable(draft.subject());
    boolean inserted =
        events.insertIfAbsent(
                type.name(),
                type.severity().name(),
                type.recipientRole(),
                draft.source().kind().name(),
                draft.source().name(),
                subject.map(NotificationSubject::kind).orElse(null),
                subject.map(NotificationSubject::ref).orElse(null),
                draft.groupKey(),
                now)
            == 1;
    if (!inserted && type.grouping() == NotificationGrouping.ONCE) return;
    // The row lock orders concurrent producers of one group until their transactions end.
    var event =
        events
            .findByGroupKeyForUpdate(draft.groupKey())
            .orElseThrow(() -> new IllegalStateException("notification group vanished"));
    if (event.getType() != type)
      throw new IllegalArgumentException(
          "notification group key " + draft.groupKey() + " belongs to " + event.getType());
    if (inserted) {
      event.start(draft.counts(), draft.attributes());
    } else {
      event.accumulate(draft.counts(), now);
    }
    pushes.enqueue(event);
    log.info(
        "event=NOTIFICATION_PUBLISHED notificationId={} type={} groupKey={} occurrence={}",
        event.getId(),
        type,
        draft.groupKey(),
        event.getOccurrenceCount());
  }
}
