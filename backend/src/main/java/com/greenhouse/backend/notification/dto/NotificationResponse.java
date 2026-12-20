package com.greenhouse.backend.notification.dto;

import com.greenhouse.backend.notification.api.NotificationSeverity;
import com.greenhouse.backend.notification.api.NotificationSourceKind;
import com.greenhouse.backend.notification.api.NotificationType;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * A notification for the requesting user. Times are UTC. The client derives display text and the
 * screen to open from {@code type}, {@code subject} and {@code attributes}.
 */
public record NotificationResponse(
    Long id,
    NotificationType type,
    NotificationSeverity severity,
    NotificationSourceKind sourceKind,
    String sourceName,
    @Schema(nullable = true) NotificationSubjectResponse subject,
    Map<String, Long> counts,
    Map<String, String> attributes,
    int occurrenceCount,
    LocalDateTime firstOccurredAt,
    LocalDateTime lastOccurredAt,
    boolean read) {

  public record NotificationSubjectResponse(String kind, String ref) {}
}
