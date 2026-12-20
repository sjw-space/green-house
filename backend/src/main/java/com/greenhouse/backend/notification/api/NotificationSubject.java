package com.greenhouse.backend.notification.api;

/**
 * What a notification points at, owned by another module: a kind code such as {@code
 * AUCTION_RESULT_DAY} and that module's identifier. The current state is always read from the
 * owner, never from the notification.
 */
public record NotificationSubject(String kind, String ref) {

  public NotificationSubject {
    if (kind == null || !kind.matches("[A-Z][A-Z0-9_]{0,49}"))
      throw new IllegalArgumentException("notification subject kind must be an upper-case code");
    if (ref == null || ref.isBlank() || ref.length() > 200)
      throw new IllegalArgumentException("notification subject ref must be 1-200 characters");
  }
}
