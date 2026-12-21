package com.greenhouse.backend.notification.api;

import java.util.Collection;
import java.util.Map;
import java.util.Set;

/**
 * Reads the current state of targets for the module that owns their kinds. Every target kind a
 * notification type declares needs a reader, or the application does not start.
 */
public interface NotificationTargetReader {

  /** Target kinds this reader judges. */
  Set<String> kinds();

  /**
   * States of the given refs of one kind, in one batch query. Refs missing from the result are
   * treated as {@link NotificationTargetState#GONE}.
   */
  Map<String, NotificationTargetState> read(String kind, Collection<String> refs);

  /**
   * Facts the client shows next to each target, such as names, dates and quantities, in one batch
   * query. Values only: the client words and formats them. Refs missing from the result show by
   * their ref. Default: no facts.
   */
  default Map<String, Map<String, String>> describe(String kind, Collection<String> refs) {
    return Map.of();
  }
}
