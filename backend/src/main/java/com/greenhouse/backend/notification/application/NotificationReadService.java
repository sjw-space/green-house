package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.notification.dto.NotificationResponse;
import com.greenhouse.backend.notification.dto.NotificationSummaryResponse;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import com.greenhouse.backend.notification.repository.NotificationReadRepository;
import java.time.Clock;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Marks notifications as read up to the occurrence the database holds now. A merge that commits
 * later raises the occurrence count and makes the notification unread again. Repeating a request
 * succeeds without change.
 */
@Service
@RequiredArgsConstructor
public class NotificationReadService {

  private final NotificationEventRepository events;
  private final NotificationReadRepository reads;
  private final NotificationQueryService queries;
  private final NotificationTargets targets;
  private final Clock clock;

  @Transactional
  public NotificationResponse markRead(NotificationRecipient recipient, long id) {
    var event =
        recipient.anonymous()
            ? null
            : events.findForRecipient(id, recipient.username(), recipient.roles()).orElse(null);
    if (event == null) throw new NotFoundException("알림을 찾을 수 없습니다.");
    var now = TimeConfig.utcNow(clock);
    int occurrence = event.getOccurrenceCount();
    if (reads.insertIfAbsent(id, recipient.username(), occurrence, now) == 0)
      reads.raise(id, recipient.username(), occurrence, now);
    return NotificationResponses.of(event, true, targets.single(List.of(event)).get(id));
  }

  @Transactional
  public NotificationSummaryResponse markAllRead(NotificationRecipient recipient, long upToId) {
    if (!recipient.anonymous()) {
      var now = TimeConfig.utcNow(clock);
      reads.raiseAll(recipient.username(), recipient.roles(), upToId, now);
      reads.insertAllAbsent(recipient.username(), recipient.roles(), upToId, now);
    }
    return queries.summary(recipient);
  }
}
