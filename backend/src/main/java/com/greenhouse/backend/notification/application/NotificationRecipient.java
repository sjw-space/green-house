package com.greenhouse.backend.notification.application;

import java.util.Set;

/** The signed-in user asking for notifications: their name and account roles. */
public record NotificationRecipient(String username, Set<String> roles) {

  public NotificationRecipient {
    roles = Set.copyOf(roles);
  }

  /** Anonymous requests (authentication disabled) see no notifications. */
  public boolean anonymous() {
    return username == null || username.isBlank() || roles.isEmpty();
  }
}
