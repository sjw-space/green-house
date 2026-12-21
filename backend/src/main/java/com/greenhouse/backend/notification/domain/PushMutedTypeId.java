package com.greenhouse.backend.notification.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import lombok.AccessLevel;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Embeddable
@EqualsAndHashCode
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PushMutedTypeId implements Serializable {

  @Column(nullable = false, length = 100)
  private String username;

  @Column(name = "notification_type", nullable = false, length = 60)
  private String notificationType;
}
