package com.greenhouse.backend.notification.dto;

import java.util.List;

/** The notification types the user receives, in declaration order, and which of them push. */
public record PushPreferencesResponse(List<PushTypePreference> types) {}
