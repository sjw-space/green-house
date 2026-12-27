package com.greenhouse.backend.notification.dto;

/** Whether the user's devices receive pushes of one notification type. */
/** {@code type} is a notification type code; the OpenAPI document lists the codes. */
public record PushTypePreference(String type, boolean enabled) {}
