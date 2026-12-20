package com.greenhouse.backend.notification.repository;

import com.greenhouse.backend.notification.domain.NotificationEventEntity;
import com.greenhouse.backend.notification.domain.PushSubscriptionEntity;
import java.time.LocalDateTime;

/**
 * A pending delivery that is due, with its subscription, its notification, how far the subscriber
 * has read it (null when never read) and whether the subscriber muted pushes of its type.
 */
public record PushDue(
    long deliveryId,
    int attempts,
    LocalDateTime createdAt,
    PushSubscriptionEntity subscription,
    NotificationEventEntity event,
    Integer readOccurrence,
    boolean muted) {

  /** The subscriber has already read the occurrence this push would announce. */
  public boolean alreadyRead() {
    return readOccurrence != null && readOccurrence >= event.getOccurrenceCount();
  }
}
