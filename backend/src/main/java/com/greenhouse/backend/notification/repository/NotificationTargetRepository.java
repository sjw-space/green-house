package com.greenhouse.backend.notification.repository;

import com.greenhouse.backend.notification.domain.NotificationTargetEntity;
import com.greenhouse.backend.notification.domain.NotificationTargetId;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface NotificationTargetRepository
    extends JpaRepository<NotificationTargetEntity, NotificationTargetId> {

  /** Refs of one kind the notification already holds, among the given ones. */
  @Query(
      """
      select t.id.ref from NotificationTargetEntity t
      where t.id.notificationId = :notificationId and t.id.kind = :kind and t.id.ref in :refs
      """)
  List<String> findStoredRefs(Long notificationId, String kind, Collection<String> refs);

  @Query("select t from NotificationTargetEntity t where t.id.notificationId in :notificationIds")
  List<NotificationTargetEntity> findByNotificationIds(Collection<Long> notificationIds);

  /**
   * Every target of one notification, at most {@code NotificationDraft.MAX_STORED_TARGETS}. Oldest
   * first, so the targets of the first occurrence lead.
   */
  @Query(
      """
      select t from NotificationTargetEntity t where t.id.notificationId = :notificationId
      order by t.firstOccurrence, t.id.kind, t.id.ref
      """)
  List<NotificationTargetEntity> findAllOf(Long notificationId);
}
