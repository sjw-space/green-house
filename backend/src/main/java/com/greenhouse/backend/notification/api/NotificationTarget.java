package com.greenhouse.backend.notification.api;

import java.util.regex.Pattern;

/**
 * A thing a notification points at, owned by another module: {@code kind} is a target kind that
 * module declared, {@code ref} identifies one thing in a format only that module (and its client
 * feature) reads, e.g. {@code lotId:reviewItemId}.
 */
public record NotificationTarget(String kind, String ref) {

  static final Pattern KIND = Pattern.compile("[A-Z][A-Z0-9_]{2,49}");
  static final int MAX_REF = 200;

  public NotificationTarget {
    if (kind == null || !KIND.matcher(kind).matches())
      throw new IllegalArgumentException("notification target kind must match " + KIND);
    if (ref == null || ref.isBlank() || ref.length() > MAX_REF)
      throw new IllegalArgumentException("notification target ref must be 1-200 characters");
  }
}
