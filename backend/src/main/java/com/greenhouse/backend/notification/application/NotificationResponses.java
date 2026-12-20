package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.notification.domain.NotificationEventEntity;
import com.greenhouse.backend.notification.dto.NotificationResponse;
import com.greenhouse.backend.notification.repository.NotificationRow;

final class NotificationResponses {

  private NotificationResponses() {}

  static NotificationResponse of(NotificationRow row) {
    return of(row.event(), row.read());
  }

  static NotificationResponse of(NotificationEventEntity event, boolean read) {
    var subject =
        event.getSubjectKind() == null
            ? null
            : new NotificationResponse.NotificationSubjectResponse(
                event.getSubjectKind(), event.getSubjectRef());
    return new NotificationResponse(
        event.getId(),
        event.getType(),
        event.getSeverity(),
        event.getSourceKind(),
        event.getSourceName(),
        subject,
        event.getCounts(),
        event.getAttributes(),
        event.getOccurrenceCount(),
        event.getFirstOccurredAt(),
        event.getLastOccurredAt(),
        read);
  }
}
