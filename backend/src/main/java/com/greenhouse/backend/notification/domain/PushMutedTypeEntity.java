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
 * A notification type the user does not want on their devices. Only the push is muted; the
 * notification still appears in the app. Rows are written with SQL in the repository.
 */
@Getter
@Entity
@Table(name = "push_muted_types")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PushMutedTypeEntity {

  @EmbeddedId private PushMutedTypeId id;

  @Column(nullable = false)
  private LocalDateTime createdAt;
}
