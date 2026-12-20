package com.greenhouse.backend.notification.api;

/** What happens when a draft arrives with the group key of an existing notification. */
public enum NotificationGrouping {
  /** Adds the counts, moves the notification to the top and makes it unread again. */
  ACCUMULATE,
  /** Keeps the existing notification unchanged. */
  ONCE
}
