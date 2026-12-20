package com.greenhouse.backend.notification.dto;

import com.greenhouse.backend.notification.api.NotificationType;

/** Whether the user's devices receive pushes of one notification type. */
public record PushTypePreference(NotificationType type, boolean enabled) {}
