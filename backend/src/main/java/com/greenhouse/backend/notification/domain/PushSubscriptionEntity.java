package com.greenhouse.backend.notification.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * One browser on one device that receives Web Push. The push service endpoint identifies it; when
 * another account subscribes the same browser, the subscription moves to that account.
 */
@Getter
@Entity
@Table(name = "push_subscriptions")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PushSubscriptionEntity {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 100)
  private String username;

  @Column(nullable = false, length = 30)
  private String role;

  @Column(nullable = false, unique = true, length = 1000)
  private String endpoint;

  @Column(nullable = false, length = 200)
  private String p256dh;

  @Column(nullable = false, length = 100)
  private String auth;

  @Column(nullable = false)
  private LocalDateTime createdAt;

  @Column(nullable = false)
  private LocalDateTime updatedAt;

  public PushSubscriptionEntity(
      String username,
      String role,
      String endpoint,
      String p256dh,
      String auth,
      LocalDateTime now) {
    this.endpoint = endpoint;
    this.createdAt = now;
    assign(username, role, p256dh, auth, now);
  }

  public void assign(String username, String role, String p256dh, String auth, LocalDateTime now) {
    this.username = username;
    this.role = role;
    this.p256dh = p256dh;
    this.auth = auth;
    this.updatedAt = now;
  }
}
