package com.greenhouse.backend.notification.dto;

import com.greenhouse.backend.notification.api.NotificationTargetState;

/** A target of a notification and its state now, as the owning module judges it. */
public record NotificationTargetStateResponse(
    String kind, String ref, NotificationTargetState state) {}
