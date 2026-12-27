package com.greenhouse.backend.notification.api;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * A kind of notification, defined by the module that publishes it: its code, severity, who receives
 * it and the keys its counts and attributes may carry. The keys are the contract with the client,
 * which reads them by name; the OpenAPI document publishes them per type.
 *
 * <p>Codes stay stable: notifications are kept 90 days, so renaming or removing a type or a key
 * needs a migration of the stored rows. New keys are added as optional attributes.
 */
public final class NotificationTypeDefinition {

  private static final Pattern CODE = Pattern.compile("[A-Z][A-Z0-9_]{2,59}");
  private static final Pattern KEY = Pattern.compile("[a-z][A-Za-z0-9]{0,39}");
  private static final int MAX_KEYS = 10;

  private final String code;
  private final NotificationSeverity severity;
  private final NotificationAudience audience;
  private final Set<String> countKeys;
  private final Map<String, Boolean> attributeKeys;
  private final Set<String> targetKinds;

  private NotificationTypeDefinition(Builder builder) {
    this.code = builder.code;
    this.severity = builder.severity;
    this.audience = builder.audience;
    this.countKeys = Collections.unmodifiableSet(new LinkedHashSet<>(builder.countKeys));
    this.attributeKeys = Collections.unmodifiableMap(new LinkedHashMap<>(builder.attributeKeys));
    this.targetKinds = Collections.unmodifiableSet(new LinkedHashSet<>(builder.targetKinds));
  }

  public static Builder of(String code, NotificationSeverity severity) {
    return new Builder(code, severity);
  }

  public static AttributeKey required(String name) {
    return new AttributeKey(name, true);
  }

  public static AttributeKey optional(String name) {
    return new AttributeKey(name, false);
  }

  public String code() {
    return code;
  }

  public NotificationSeverity severity() {
    return severity;
  }

  public NotificationAudience audience() {
    return audience;
  }

  /** Counts every draft carries; they add up when drafts merge. */
  public Set<String> countKeys() {
    return countKeys;
  }

  /** Attribute keys and whether each is required. The first draft's values are kept. */
  public Map<String, Boolean> attributeKeys() {
    return attributeKeys;
  }

  /** Kinds of targets drafts of this type may point at; empty when they point at none. */
  public Set<String> targetKinds() {
    return targetKinds;
  }

  /** Start of every group key of this type, e.g. {@code auction-window-expired}. */
  public String groupPrefix() {
    return code.toLowerCase(Locale.ROOT).replace('_', '-');
  }

  /** Refuses content this type did not declare, so a typo fails in the producer's tests. */
  void check(
      String recipient,
      Map<String, Long> counts,
      Map<String, String> attributes,
      Collection<NotificationTarget> targets) {
    if (audience.isPerson() && recipient == null)
      throw new IllegalArgumentException(code + " needs a recipient");
    if (!audience.isPerson() && recipient != null)
      throw new IllegalArgumentException(code + " goes to role " + audience.role());
    if (!counts.keySet().equals(countKeys))
      throw new IllegalArgumentException(
          code + " counts must be " + countKeys + ", got " + counts.keySet());
    for (String key : attributes.keySet())
      if (!attributeKeys.containsKey(key))
        throw new IllegalArgumentException(code + " does not declare attribute " + key);
    attributeKeys.forEach(
        (key, required) -> {
          if (required && !attributes.containsKey(key))
            throw new IllegalArgumentException(code + " needs attribute " + key);
        });
    for (var target : targets)
      if (!targetKinds.contains(target.kind()))
        throw new IllegalArgumentException(code + " does not point at " + target.kind());
  }

  @Override
  public String toString() {
    return code;
  }

  public record AttributeKey(String name, boolean required) {}

  public static final class Builder {

    private final String code;
    private final NotificationSeverity severity;
    private NotificationAudience audience;
    private final List<String> countKeys = new ArrayList<>();
    private final Map<String, Boolean> attributeKeys = new LinkedHashMap<>();
    private final Set<String> targetKinds = new LinkedHashSet<>();

    private Builder(String code, NotificationSeverity severity) {
      if (code == null || !CODE.matcher(code).matches())
        throw new IllegalArgumentException("notification type code must match " + CODE);
      this.code = code;
      this.severity = Objects.requireNonNull(severity, "severity");
    }

    public Builder audience(NotificationAudience audience) {
      this.audience = Objects.requireNonNull(audience, "audience");
      return this;
    }

    public Builder counts(String... keys) {
      for (String key : keys) {
        requireKey(key);
        if (countKeys.contains(key)) throw duplicate(key);
        countKeys.add(key);
      }
      return this;
    }

    public Builder attributes(AttributeKey... keys) {
      for (var key : keys) {
        requireKey(key.name());
        if (attributeKeys.putIfAbsent(key.name(), key.required()) != null)
          throw duplicate(key.name());
      }
      return this;
    }

    /** Kinds of targets this type points at; each needs a {@link NotificationTargetReader}. */
    public Builder targets(String... kinds) {
      for (String kind : kinds) {
        if (kind == null || !NotificationTarget.KIND.matcher(kind).matches())
          throw new IllegalArgumentException(
              code + " target kind must match " + NotificationTarget.KIND);
        if (!targetKinds.add(kind)) throw duplicate(kind);
      }
      return this;
    }

    public NotificationTypeDefinition build() {
      if (audience == null) throw new IllegalArgumentException(code + " needs an audience");
      if (countKeys.size() > MAX_KEYS || attributeKeys.size() > MAX_KEYS)
        throw new IllegalArgumentException(code + " declares more than " + MAX_KEYS + " keys");
      return new NotificationTypeDefinition(this);
    }

    private void requireKey(String key) {
      if (key == null || !KEY.matcher(key).matches())
        throw new IllegalArgumentException(code + " key must match " + KEY + ": " + key);
    }

    private IllegalArgumentException duplicate(String key) {
      return new IllegalArgumentException(code + " declares " + key + " twice");
    }
  }
}
