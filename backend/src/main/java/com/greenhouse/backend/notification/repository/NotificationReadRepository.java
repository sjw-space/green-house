package com.greenhouse.backend.notification.repository;

import com.greenhouse.backend.notification.domain.NotificationReadEntity;
import com.greenhouse.backend.notification.domain.NotificationReadId;
import java.time.LocalDateTime;
import java.util.Collection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Read marks only move forward; concurrent marks of the same user never fail. */
public interface NotificationReadRepository
    extends JpaRepository<NotificationReadEntity, NotificationReadId> {

  @Modifying
  @Query(
      value =
          """
          INSERT INTO notification_reads (event_id, username, read_occurrence, read_at)
          VALUES (:eventId, :username, :occurrence, :readAt)
          ON CONFLICT DO NOTHING
          """,
      nativeQuery = true)
  int insertIfAbsent(long eventId, String username, int occurrence, LocalDateTime readAt);

  @Modifying
  @Query(
      value =
          """
          UPDATE notification_reads SET read_occurrence = :occurrence, read_at = :readAt
          WHERE event_id = :eventId AND username = :username AND read_occurrence < :occurrence
          """,
      nativeQuery = true)
  int raise(long eventId, String username, int occurrence, LocalDateTime readAt);

  /** Raises existing marks of the user's notifications up to {@code upToId}. */
  @Modifying
  @Query(
      value =
          """
          UPDATE notification_reads r
          SET read_occurrence = (
                  SELECT e.occurrence_count FROM notification_events e WHERE e.id = r.event_id),
              read_at = :readAt
          WHERE r.username = :username
            AND r.event_id IN (
                SELECT e.id FROM notification_events e
                WHERE (e.recipient_role IN (:roles) OR e.recipient_username = :username)
                  AND e.id <= :upToId
                  AND e.occurrence_count > r.read_occurrence)
          """,
      nativeQuery = true)
  int raiseAll(String username, Collection<String> roles, long upToId, LocalDateTime readAt);

  /** Marks the user's never-read notifications up to {@code upToId}. */
  @Modifying
  @Query(
      value =
          """
          INSERT INTO notification_reads (event_id, username, read_occurrence, read_at)
          SELECT e.id, :username, e.occurrence_count, :readAt FROM notification_events e
          WHERE (e.recipient_role IN (:roles) OR e.recipient_username = :username)
                  AND e.id <= :upToId
            AND NOT EXISTS (
                SELECT 1 FROM notification_reads x
                WHERE x.event_id = e.id AND x.username = :username)
          ON CONFLICT DO NOTHING
          """,
      nativeQuery = true)
  int insertAllAbsent(String username, Collection<String> roles, long upToId, LocalDateTime readAt);

  @Modifying
  @Query(
      "delete from NotificationReadEntity r where r.id.eventId in (select e.id from"
          + " NotificationEventEntity e where e.lastOccurredAt < :cutoff)")
  int deleteOfEventsLastOccurredBefore(LocalDateTime cutoff);
}
