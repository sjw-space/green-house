package com.greenhouse.backend.dashboard.domain;

/**
 * Items the dashboard asks the user to check today. Declaration order is the display order: most
 * severe first, then by business priority within the same severity.
 */
public enum DashboardAttentionType {
  ABNORMAL_ORCHID_GROUPS(DashboardAttentionSeverity.CRITICAL),
  AUCTION_REVIEW_REQUIRED(DashboardAttentionSeverity.CRITICAL),
  WARNING_ORCHID_GROUPS(DashboardAttentionSeverity.WARNING),
  AUCTION_RETURN_PENDING(DashboardAttentionSeverity.WARNING),
  DRAFT_SALES_SLIPS(DashboardAttentionSeverity.INFO),
  OPEN_WORK_OPERATIONS(DashboardAttentionSeverity.INFO);

  private final DashboardAttentionSeverity severity;

  DashboardAttentionType(DashboardAttentionSeverity severity) {
    this.severity = severity;
  }

  public DashboardAttentionSeverity severity() {
    return severity;
  }
}
