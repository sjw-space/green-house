package com.greenhouse.backend.notification.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** Marks notifications up to {@code upToId} (the summary's latest id) as read. */
public record NotificationReadAllRequest(@NotNull @Positive Long upToId) {}
