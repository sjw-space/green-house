package com.greenhouse.backend.notification.api;

import static com.greenhouse.backend.notification.api.NotificationSeverity.INFO;
import static com.greenhouse.backend.notification.api.NotificationSeverity.WARNING;

/**
 * Kinds of notifications. Each kind owns its severity and the role that receives it; drafts with
 * the group key of an existing notification add to it. Display text belongs to the client.
 */
public enum NotificationType {
  /** New fax auction result rows for one auction house and auction date. */
  AUCTION_RESULT_ARRIVED(INFO, Recipients.ADMIN),
  /** Lots that received a round failure inference on one business day. */
  AUCTION_ROUND_FAILURE_INFERRED(WARNING, Recipients.ADMIN),
  /** Lots whose auction window ended with a remainder on one business day. */
  AUCTION_WINDOW_EXPIRED(WARNING, Recipients.ADMIN);

  private final NotificationSeverity severity;
  private final String recipientRole;

  NotificationType(NotificationSeverity severity, String recipientRole) {
    this.severity = severity;
    this.recipientRole = recipientRole;
  }

  public NotificationSeverity severity() {
    return severity;
  }

  /** Account role name (without the {@code ROLE_} prefix) that receives this kind. */
  public String recipientRole() {
    return recipientRole;
  }

  private static final class Recipients {
    static final String ADMIN = "ADMIN";
  }
}
