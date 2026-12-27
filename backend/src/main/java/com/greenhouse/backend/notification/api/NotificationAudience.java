package com.greenhouse.backend.notification.api;

/**
 * Who receives a kind of notification: everyone with an account role, or one person (an account, or
 * a profile when profiles are used) named by each draft.
 */
public record NotificationAudience(String role) {

  public NotificationAudience {
    if (role != null && !role.matches("[A-Z][A-Z_]{0,29}"))
      throw new IllegalArgumentException("notification audience role must be an upper-case code");
  }

  /** Everyone whose account has {@code role} (without {@code ROLE_}). */
  public static NotificationAudience role(String role) {
    if (role == null) throw new IllegalArgumentException("notification audience role is required");
    return new NotificationAudience(role);
  }

  /** The one person each draft names as its recipient. */
  public static NotificationAudience person() {
    return new NotificationAudience(null);
  }

  public boolean isPerson() {
    return role == null;
  }
}
