package com.greenhouse.backend.notification.dto;

/** How many of the user's devices the push services accepted the test push for. */
public record PushTestResponse(int subscriptions, int delivered) {}
