package com.greenhouse.backend.notification.api;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * A fact to notify about. Drafts of the same type, scope and recipient merge into one notification:
 * counts add up, attributes of the first draft are kept.
 *
 * @param targets what the notification points at, without duplicates; merged drafts keep the union
 *     (up to {@value #MAX_STORED_TARGETS} per notification). Empty when it points at a list screen
 * @param scope what bounds one notification, e.g. a business date or {@code houseId:auctionDate}
 * @param recipient the person receiving it, for {@link NotificationAudience#person()} types only
 * @param counts numbers that accumulate, exactly the type's count keys
 * @param attributes identifying values for the client (ids, dates, names at publish time); never
 *     display text
 */
public record NotificationDraft(
    NotificationTypeDefinition type,
    NotificationSource source,
    String scope,
    String recipient,
    Map<String, Long> counts,
    Map<String, String> attributes,
    List<NotificationTarget> targets) {

  private static final int MAX_GROUP_KEY = 200;

  /** Targets one notification keeps; the counts carry the exact number. */
  public static final int MAX_STORED_TARGETS = 200;

  public NotificationDraft {
    Objects.requireNonNull(type, "type");
    Objects.requireNonNull(source, "source");
    if (scope == null || scope.isBlank())
      throw new IllegalArgumentException("notification scope is required");
    if (recipient != null && (recipient.isBlank() || recipient.length() > 100))
      throw new IllegalArgumentException("notification recipient must be 1-100 characters");
    counts = Map.copyOf(counts == null ? Map.of() : counts);
    attributes = Map.copyOf(attributes == null ? Map.of() : attributes);
    targets = List.copyOf(new LinkedHashSet<>(targets == null ? List.of() : targets));
    if (counts.values().stream().anyMatch(value -> value < 0))
      throw new IllegalArgumentException("notification counts must not be negative");
    if (attributes.values().stream().anyMatch(value -> value.length() > 200))
      throw new IllegalArgumentException("notification attribute values must be at most 200");
    type.check(recipient, counts, attributes, targets);
    if (groupKey(type, recipient, scope).length() > MAX_GROUP_KEY)
      throw new IllegalArgumentException("notification group key must be at most 200 characters");
  }

  public static Builder of(NotificationTypeDefinition type, NotificationSource source) {
    return new Builder(type, source);
  }

  /** Drafts with the same key become one notification. */
  public String groupKey() {
    return groupKey(type, recipient, scope);
  }

  private static String groupKey(NotificationTypeDefinition type, String recipient, String scope) {
    return type.groupPrefix() + (recipient == null ? "" : ":" + recipient) + ":" + scope;
  }

  public static final class Builder {

    private final NotificationTypeDefinition type;
    private final NotificationSource source;
    private String scope;
    private String recipient;
    private final Map<String, Long> counts = new LinkedHashMap<>();
    private final Map<String, String> attributes = new LinkedHashMap<>();
    private final List<NotificationTarget> targets = new ArrayList<>();

    private Builder(NotificationTypeDefinition type, NotificationSource source) {
      this.type = type;
      this.source = source;
    }

    public Builder target(String kind, String ref) {
      targets.add(new NotificationTarget(kind, ref));
      return this;
    }

    public Builder targets(Collection<NotificationTarget> added) {
      targets.addAll(added);
      return this;
    }

    public Builder scope(String scope) {
      this.scope = scope;
      return this;
    }

    public Builder recipient(String recipient) {
      this.recipient = recipient;
      return this;
    }

    public Builder count(String key, long value) {
      counts.put(key, value);
      return this;
    }

    /** A null value leaves an optional attribute out. */
    public Builder attribute(String key, String value) {
      if (value != null) attributes.put(key, value);
      return this;
    }

    public NotificationDraft build() {
      return new NotificationDraft(type, source, scope, recipient, counts, attributes, targets);
    }
  }
}
