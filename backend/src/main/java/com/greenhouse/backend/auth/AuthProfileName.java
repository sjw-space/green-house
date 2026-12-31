package com.greenhouse.backend.auth;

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

/** The display name a person chose in the app; it replaces the configured one. */
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "auth_profile_names")
public class AuthProfileName {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "profile_id", nullable = false, unique = true, length = 30)
  private String profileId;

  @Column(
      name = "display_name",
      nullable = false,
      unique = true,
      length = AuthProfile.MAX_DISPLAY_NAME)
  private String displayName;

  @Column(name = "updated_at", nullable = false)
  private LocalDateTime updatedAt;

  AuthProfileName(String profileId) {
    this.profileId = profileId;
  }

  void rename(String displayName, LocalDateTime now) {
    this.displayName = displayName;
    this.updatedAt = now;
  }
}
