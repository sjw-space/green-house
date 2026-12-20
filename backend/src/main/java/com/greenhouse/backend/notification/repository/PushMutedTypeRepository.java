package com.greenhouse.backend.notification.repository;

import com.greenhouse.backend.notification.api.NotificationType;
import com.greenhouse.backend.notification.domain.PushMutedTypeEntity;
import com.greenhouse.backend.notification.domain.PushMutedTypeId;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface PushMutedTypeRepository
    extends JpaRepository<PushMutedTypeEntity, PushMutedTypeId> {

  @Query("select m.id.notificationType from PushMutedTypeEntity m where m.id.username = :username")
  List<NotificationType> findTypesOf(String username);

  /** Mutes the type for the user; muting it again changes nothing. */
  @Modifying
  @Query(
      value =
          """
          INSERT INTO push_muted_types (username, notification_type, created_at)
          VALUES (:username, :type, :now)
          ON CONFLICT DO NOTHING
          """,
      nativeQuery = true)
  int mute(String username, String type, LocalDateTime now);

  @Modifying
  @Query(
      "delete from PushMutedTypeEntity m where m.id.username = :username"
          + " and m.id.notificationType = :type")
  int unmute(String username, NotificationType type);
}
