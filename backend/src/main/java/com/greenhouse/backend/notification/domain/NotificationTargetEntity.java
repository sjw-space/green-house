package com.greenhouse.backend.notification.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.domain.Persistable;

/** One target of a notification, added by the occurrence {@link #firstOccurrence}. */
@Getter
@Entity
@Table(name = "notification_targets")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class NotificationTargetEntity implements Persistable<NotificationTargetId> {

  @EmbeddedId private NotificationTargetId id;

  @Column(nullable = false)
  private int firstOccurrence;

  // The id is assigned, so saving persists directly instead of looking the row up first.
  @Transient private boolean fresh;

  public NotificationTargetEntity(long notificationId, String kind, String ref, int occurrence) {
    this.id = new NotificationTargetId(notificationId, kind, ref);
    this.firstOccurrence = occurrence;
    this.fresh = true;
  }

  @Override
  public boolean isNew() {
    return fresh;
  }

  @PostLoad
  @PostPersist
  void stored() {
    fresh = false;
  }
}
