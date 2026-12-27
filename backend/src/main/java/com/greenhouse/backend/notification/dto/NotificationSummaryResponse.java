package com.greenhouse.backend.notification.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Unread count for the header and the newest notification id, which bounds "mark all as read" to
 * what the user could have seen.
 */
public record NotificationSummaryResponse(
    long unreadCount, @Schema(nullable = true) Long latestId) {}
