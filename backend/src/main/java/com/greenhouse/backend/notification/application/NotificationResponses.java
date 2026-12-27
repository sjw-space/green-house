package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.notification.domain.NotificationEventEntity;
import com.greenhouse.backend.notification.dto.NotificationResponse;
import com.greenhouse.backend.notification.dto.NotificationResponse.NotificationTargetResponse;

final class NotificationResponses {

  private NotificationResponses() {}

  /**
   * @param target the only target, for notifications with exactly one
   */
  static NotificationResponse of(
      NotificationEventEntity event, boolean read, NotificationTargetResponse target) {
    return new NotificationResponse(
        event.getId(),
        event.getType(),
        event.getSeverity(),
        event.getSourceKind(),
        event.getSourceName(),
        event.getCounts(),
        event.getAttributes(),
        event.getTargetCount(),
        event.isTargetsTruncated(),
        event.getTargetCount() == 1 ? target : null,
        event.getOccurrenceCount(),
        event.getFirstOccurredAt(),
        event.getLastOccurredAt(),
        read);
  }
}
