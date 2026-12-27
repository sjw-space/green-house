package com.greenhouse.backend.notification.repository;

import com.greenhouse.backend.notification.domain.NotificationEventEntity;

/** A notification with how far the requesting user has read it (null when never read). */
public record NotificationRow(NotificationEventEntity event, Integer readOccurrence) {

  public boolean read() {
    return readOccurrence != null && readOccurrence >= event.getOccurrenceCount();
  }
}
