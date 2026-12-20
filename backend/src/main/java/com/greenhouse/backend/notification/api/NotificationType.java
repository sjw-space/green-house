package com.greenhouse.backend.notification.api;

import static com.greenhouse.backend.notification.api.NotificationGrouping.ACCUMULATE;
import static com.greenhouse.backend.notification.api.NotificationGrouping.ONCE;
import static com.greenhouse.backend.notification.api.NotificationSeverity.INFO;
import static com.greenhouse.backend.notification.api.NotificationSeverity.WARNING;

/**
 * Kinds of notifications. Each kind owns its severity, the role that receives it and how repeated
 * facts are grouped. Display text belongs to the client.
 */
public enum NotificationType {
  /** New fax auction result rows for one auction house and auction date. */
  AUCTION_RESULT_ARRIVED(INFO, Recipients.ADMIN, ACCUMULATE),
  /** A fax result whose auction house could not be determined from the sender number. */
  FAX_RESULT_HELD(WARNING, Recipients.ADMIN, ONCE),
  /** Lots that received a round failure inference on one business day. */
  AUCTION_ROUND_FAILURE_INFERRED(WARNING, Recipients.ADMIN, ACCUMULATE),
  /** Lots whose auction window ended with a remainder on one business day. */
  AUCTION_WINDOW_EXPIRED(WARNING, Recipients.ADMIN, ACCUMULATE);

  private final NotificationSeverity severity;
  private final String recipientRole;
  private final NotificationGrouping grouping;

  NotificationType(
      NotificationSeverity severity, String recipientRole, NotificationGrouping grouping) {
    this.severity = severity;
    this.recipientRole = recipientRole;
    this.grouping = grouping;
  }

  public NotificationSeverity severity() {
    return severity;
  }

  /** Account role name (without the {@code ROLE_} prefix) that receives this kind. */
  public String recipientRole() {
    return recipientRole;
  }

  public NotificationGrouping grouping() {
    return grouping;
  }

  private static final class Recipients {
    static final String ADMIN = "ADMIN";
  }
}
