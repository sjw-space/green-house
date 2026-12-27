package com.greenhouse.backend.notification.api;

/** Who produced the fact a notification reports. */
public enum NotificationSourceKind {
  SYSTEM_JOB,
  USER_ACTION,
  AI_AGENT,
  DEVICE
}
