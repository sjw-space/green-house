package com.greenhouse.backend.notification.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Outbox row for one push of a notification to one subscription. Rows are inserted and finished
 * through the repository's bulk statements; the entity maps the table for queries and the test
 * schema.
 */
@Getter
@Entity
@Table(name = "push_deliveries")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PushDeliveryEntity {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private Long eventId;

  @Column(nullable = false)
  private Long subscriptionId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private PushDeliveryStatus status;

  @Column(nullable = false)
  private int attempts;

  @Column(nullable = false)
  private LocalDateTime notBefore;

  @Column(nullable = false)
  private LocalDateTime createdAt;

  private LocalDateTime finishedAt;

  @Column(length = 200)
  private String lastError;
}
