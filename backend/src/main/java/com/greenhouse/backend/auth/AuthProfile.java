package com.greenhouse.backend.auth;

/**
 * A person using a shared sign-in. The id is what records keep (notification reads, push
 * subscriptions, audit); the display name can change without losing them.
 */
public record AuthProfile(String id, String displayName) {

  public static final int MAX_DISPLAY_NAME = 20;
}
