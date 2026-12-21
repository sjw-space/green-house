package com.greenhouse.backend.notification.repository;

import com.greenhouse.backend.notification.domain.PushDeliveryEntity;
import com.greenhouse.backend.notification.domain.PushDeliveryStatus;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface PushDeliveryRepository extends JpaRepository<PushDeliveryEntity, Long> {

  /**
   * Queues the notification for every subscription of the recipient role, or of the recipient
   * person when {@code role} is null, that has no pending delivery of it yet. Callers hold the
   * notification's row lock, so concurrent occurrences of one notification never queue twice; the
   * partial unique index guards it in PostgreSQL too.
   */
  @Modifying
  @Query(
      value =
          """
          INSERT INTO push_deliveries
              (event_id, subscription_id, status, attempts, not_before, created_at)
          SELECT :eventId, s.id, 'PENDING', 0, :notBefore, :now
          FROM push_subscriptions s
          WHERE (s.role = :role OR s.username = :username)
            AND NOT EXISTS (
              SELECT 1 FROM push_deliveries d
              WHERE d.event_id = :eventId AND d.subscription_id = s.id AND d.status = 'PENDING')
          """,
      nativeQuery = true)
  int enqueue(
      long eventId, String role, String username, LocalDateTime notBefore, LocalDateTime now);

  @Query(
      """
      select new com.greenhouse.backend.notification.repository.PushDue(
          d.id, d.attempts, d.createdAt, s, e, r.readOccurrence,
          case when m.id.username is null then false else true end)
      from PushDeliveryEntity d
      join PushSubscriptionEntity s on s.id = d.subscriptionId
      join NotificationEventEntity e on e.id = d.eventId
      left join NotificationReadEntity r
          on r.id.eventId = e.id and r.id.username = s.username
      left join PushMutedTypeEntity m
          on m.id.username = s.username and m.id.notificationType = e.type
      where d.status = com.greenhouse.backend.notification.domain.PushDeliveryStatus.PENDING
        and d.notBefore <= :now
      order by d.id
      """)
  List<PushDue> findDue(LocalDateTime now, Pageable limit);

  @Modifying
  @Query(
      """
      update PushDeliveryEntity d
      set d.status = :status, d.attempts = d.attempts + :attempted, d.finishedAt = :now,
          d.lastError = :error
      where d.id = :id
        and d.status = com.greenhouse.backend.notification.domain.PushDeliveryStatus.PENDING
      """)
  int finish(long id, PushDeliveryStatus status, int attempted, LocalDateTime now, String error);

  @Modifying
  @Query(
      """
      update PushDeliveryEntity d
      set d.attempts = d.attempts + 1, d.notBefore = :notBefore, d.lastError = :error
      where d.id = :id
        and d.status = com.greenhouse.backend.notification.domain.PushDeliveryStatus.PENDING
      """)
  int retryLater(long id, LocalDateTime notBefore, String error);

  @Modifying
  @Query("delete from PushDeliveryEntity d where d.subscriptionId = :subscriptionId")
  int deleteBySubscription(long subscriptionId);

  @Modifying
  @Query(
      "delete from PushDeliveryEntity d where d.eventId in (select e.id from"
          + " NotificationEventEntity e where e.lastOccurredAt < :cutoff)")
  int deleteOfEventsLastOccurredBefore(LocalDateTime cutoff);

  @Modifying
  @Query("delete from PushDeliveryEntity d where d.finishedAt < :cutoff")
  int deleteFinishedBefore(LocalDateTime cutoff);
}
