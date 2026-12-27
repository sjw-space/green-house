package com.greenhouse.backend.notification.api;

import java.util.Objects;

/** The producer of a notification, e.g. a scheduled task by its metric task name. */
public record NotificationSource(NotificationSourceKind kind, String name) {

  public NotificationSource {
    Objects.requireNonNull(kind, "kind");
    if (name == null || name.isBlank() || name.length() > 100)
      throw new IllegalArgumentException("notification source name must be 1-100 characters");
  }

  public static NotificationSource systemJob(String name) {
    return new NotificationSource(NotificationSourceKind.SYSTEM_JOB, name);
  }
}
