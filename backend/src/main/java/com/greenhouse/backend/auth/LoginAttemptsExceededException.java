package com.greenhouse.backend.auth;

import java.time.Duration;
import lombok.Getter;

/** Too many sign-in attempts from one client address. */
@Getter
class LoginAttemptsExceededException extends RuntimeException {

  private final Duration retryAfter;

  LoginAttemptsExceededException(Duration retryAfter) {
    super("Too many sign-in attempts");
    this.retryAfter = retryAfter;
  }
}
