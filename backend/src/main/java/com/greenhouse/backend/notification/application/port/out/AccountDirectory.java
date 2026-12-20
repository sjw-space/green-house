package com.greenhouse.backend.notification.application.port.out;

/** The sign-in accounts as they are configured now. */
public interface AccountDirectory {

  /**
   * Whether the account exists and still has the role (without the {@code ROLE_} prefix). True when
   * the server has no account list to check against.
   */
  boolean holds(String username, String role);
}
