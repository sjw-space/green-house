package com.greenhouse.backend.dashboard.dto;

import com.greenhouse.backend.dashboard.domain.DashboardAttentionSeverity;
import com.greenhouse.backend.dashboard.domain.DashboardAttentionType;

public record DashboardAttentionResponse(
    DashboardAttentionType type, DashboardAttentionSeverity severity, long count) {

  public static DashboardAttentionResponse of(DashboardAttentionType type, long count) {
    return new DashboardAttentionResponse(type, type.severity(), count);
  }
}
