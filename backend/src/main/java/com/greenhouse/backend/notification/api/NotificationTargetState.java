package com.greenhouse.backend.notification.api;

/** Where a target stands now, judged by the module that owns it. */
public enum NotificationTargetState {
  /** Work is left on it. */
  OPEN,
  /** Handled: confirmed, dismissed or resolved. */
  CLOSED,
  /** The thing no longer exists. */
  GONE,
  /** It has nothing to handle, e.g. a day of results. */
  NONE
}
