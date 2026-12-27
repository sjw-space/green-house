package com.greenhouse.backend.common.application;

/**
 * Who may still act in the system, for work that runs outside a request such as push delivery. The
 * authentication module provides it; without one every user is accepted.
 */
public interface SignInDirectory {

  /** Whether {@code username} still exists and acts with {@code role} (without {@code ROLE_}). */
  boolean holds(String username, String role);
}
