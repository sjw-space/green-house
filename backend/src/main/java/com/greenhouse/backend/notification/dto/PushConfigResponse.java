package com.greenhouse.backend.notification.dto;

/**
 * Whether this server sends Web Push, the VAPID public key browsers subscribe with, and the farm
 * time quiet hours ({@code HH:mm}) during which pushes wait; equal times mean none.
 */
public record PushConfigResponse(
    boolean enabled, String publicKey, String quietStart, String quietEnd) {}
