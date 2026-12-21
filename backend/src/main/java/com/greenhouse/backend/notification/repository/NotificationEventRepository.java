package com.greenhouse.backend.notification.repository;

import com.greenhouse.backend.notification.domain.NotificationEventEntity;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface NotificationEventRepository extends JpaRepository<NotificationEventEntity, Long> {

  /**
   * Inserts the group's row unless it exists; the group key is the only unique key besides the
   * generated id. A concurrent insert of the same key waits for the first one and inserts nothing.
   *
   * @return 1 when inserted, 0 when the group already existed
   */
  @Modifying(flushAutomatically = true)
  @Query(
      value =
          """
          INSERT INTO notification_events (type, severity, recipient_role, recipient_username,
              source_kind, source_name, group_key, occurrence_count, first_occurred_at,
              last_occurred_at, target_count, targets_truncated)
          VALUES (:type, :severity, :recipientRole, :recipientUsername, :sourceKind,
              :sourceName, :groupKey, 1, :occurredAt, :occurredAt, 0, false)
          ON CONFLICT DO NOTHING
          """,
      nativeQuery = true)
  int insertIfAbsent(
      String type,
      String severity,
      String recipientRole,
      String recipientUsername,
      String sourceKind,
      String sourceName,
      String groupKey,
      LocalDateTime occurredAt);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select e from NotificationEventEntity e where e.groupKey = :groupKey")
  Optional<NotificationEventEntity> findByGroupKeyForUpdate(String groupKey);

  @Query(
      """
      select e from NotificationEventEntity e
      where e.id = :id and (e.recipientRole in :roles or e.recipientUsername = :username)
      """)
  Optional<NotificationEventEntity> findForRecipient(
      Long id, String username, Collection<String> roles);

  @Query(
      """
      select new com.greenhouse.backend.notification.repository.NotificationRow(
          e, r.readOccurrence)
      from NotificationEventEntity e
      left join NotificationReadEntity r
          on r.id.eventId = e.id and r.id.username = :username
      where e.id = :id and (e.recipientRole in :roles or e.recipientUsername = :username)
      """)
  Optional<NotificationRow> findRowForRecipient(Long id, String username, Collection<String> roles);

  @Query(
      value =
          """
          select new com.greenhouse.backend.notification.repository.NotificationRow(
              e, r.readOccurrence)
          from NotificationEventEntity e
          left join NotificationReadEntity r
              on r.id.eventId = e.id and r.id.username = :username
          where (e.recipientRole in :roles or e.recipientUsername = :username)
            and (:unreadOnly = false or r.readOccurrence is null
                 or r.readOccurrence < e.occurrenceCount)
          order by e.lastOccurredAt desc, e.id desc
          """,
      countQuery =
          """
          select count(e) from NotificationEventEntity e
          left join NotificationReadEntity r
              on r.id.eventId = e.id and r.id.username = :username
          where (e.recipientRole in :roles or e.recipientUsername = :username)
            and (:unreadOnly = false or r.readOccurrence is null
                 or r.readOccurrence < e.occurrenceCount)
          """)
  Page<NotificationRow> findVisible(
      String username, Collection<String> roles, boolean unreadOnly, Pageable pageable);

  @Query(
      """
      select count(e) from NotificationEventEntity e
      where (e.recipientRole in :roles or e.recipientUsername = :username)
        and not exists (
            select 1 from NotificationReadEntity r
            where r.id.eventId = e.id and r.id.username = :username
              and r.readOccurrence >= e.occurrenceCount)
      """)
  long countUnread(String username, Collection<String> roles);

  @Query(
      "select max(e.id) from NotificationEventEntity e"
          + " where e.recipientRole in :roles or e.recipientUsername = :username")
  Optional<Long> findLatestId(String username, Collection<String> roles);

  @Modifying
  @Query("delete from NotificationEventEntity e where e.lastOccurredAt < :cutoff")
  int deleteLastOccurredBefore(LocalDateTime cutoff);
}
