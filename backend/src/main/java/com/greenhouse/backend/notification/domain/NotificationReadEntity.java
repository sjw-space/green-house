package com.greenhouse.backend.notification.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * How far one user has read a notification. A notification is unread while {@code readOccurrence}
 * is below its occurrence count, so a merge that commits after the read makes it unread again. Rows
 * are written with SQL in the repository.
 */
@Getter
@Entity
@Table(name = "notification_reads")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class NotificationReadEntity {

  @EmbeddedId private NotificationReadId id;

  @Column(nullable = false)
  private int readOccurrence;

  @Column(nullable = false)
  private LocalDateTime readAt;
}
