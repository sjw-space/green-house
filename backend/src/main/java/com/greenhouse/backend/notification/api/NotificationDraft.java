package com.greenhouse.backend.notification.api;

import java.util.Map;
import java.util.Objects;

/**
 * A fact to notify about.
 *
 * @param subject what the notification points at; null when it points at a list screen
 * @param groupKey drafts with the same key become one notification (see {@link
 *     NotificationGrouping}); include a business date to bound how much one notification gathers
 * @param counts numbers that accumulate, e.g. {@code results=3}
 * @param attributes identifying values for the client, e.g. an auction house id; never display text
 */
public record NotificationDraft(
    NotificationType type,
    NotificationSource source,
    NotificationSubject subject,
    String groupKey,
    Map<String, Long> counts,
    Map<String, String> attributes) {

  private static final int MAX_ENTRIES = 10;

  public NotificationDraft {
    Objects.requireNonNull(type, "type");
    Objects.requireNonNull(source, "source");
    if (groupKey == null || groupKey.isBlank() || groupKey.length() > 200)
      throw new IllegalArgumentException("notification group key must be 1-200 characters");
    counts = Map.copyOf(counts == null ? Map.of() : counts);
    attributes = Map.copyOf(attributes == null ? Map.of() : attributes);
    if (counts.size() > MAX_ENTRIES || attributes.size() > MAX_ENTRIES)
      throw new IllegalArgumentException("notification has too many counts or attributes");
    if (counts.values().stream().anyMatch(value -> value < 0))
      throw new IllegalArgumentException("notification counts must not be negative");
    if (attributes.values().stream().anyMatch(value -> value.length() > 200))
      throw new IllegalArgumentException("notification attribute values must be at most 200");
  }
}
