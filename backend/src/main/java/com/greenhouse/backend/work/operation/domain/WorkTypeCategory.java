package com.greenhouse.backend.work.operation.domain;

/**
 * The same grouping the work registration screen shows, independent of whether a type is active.
 */
public enum WorkTypeCategory {
  /** Record-only work that users register and may define themselves. */
  GENERAL,
  /** Work that creates, ends, moves or changes orchid groups through its own workflow. */
  STRUCTURE_CHANGE,
  /** Recorded by another flow (inbound) or paused; never offered for registration. */
  NOT_REGISTERED
}
