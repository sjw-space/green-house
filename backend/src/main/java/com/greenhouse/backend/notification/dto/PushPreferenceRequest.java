package com.greenhouse.backend.notification.dto;

import jakarta.validation.constraints.NotNull;

public record PushPreferenceRequest(@NotNull Boolean enabled) {}
