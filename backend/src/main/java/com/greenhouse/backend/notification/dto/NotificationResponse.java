package com.greenhouse.backend.notification.dto;

import com.greenhouse.backend.notification.api.NotificationSeverity;
import com.greenhouse.backend.notification.api.NotificationSourceKind;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * A notification for the requesting user. Times are UTC. The client derives display text and the
 * screen to open from {@code type}, {@code attributes} and the target.
 */
public record NotificationResponse(
    Long id,
    String type,
    NotificationSeverity severity,
    NotificationSourceKind sourceKind,
    String sourceName,
    Map<String, Long> counts,
    Map<String, String> attributes,
    @Schema(description = "저장된 대상 수. 최대 200") int targetCount,
    @Schema(description = "상한을 넘어 저장하지 못한 대상이 있음") boolean targetsTruncated,
    @Schema(nullable = true, description = "대상이 하나일 때 그 대상") NotificationTargetResponse target,
    int occurrenceCount,
    LocalDateTime firstOccurredAt,
    LocalDateTime lastOccurredAt,
    boolean read) {

  /** A target as its owning module identifies it. */
  public record NotificationTargetResponse(String kind, String ref) {}
}
