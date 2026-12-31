package com.greenhouse.backend.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.stereotype.Component;

/**
 * Per-process limit on sign-in attempts of one client address since its last success. It is not
 * kept per account: everyone shares one, so a stranger could lock the whole farm out. Signed-in
 * sessions are not affected.
 */
@Slf4j
@Component
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@RequiredArgsConstructor
public class LoginAttemptLimiter {

  static final int MAX_ATTEMPTS = 10;
  static final Duration WINDOW = Duration.ofMinutes(10);
  private static final int CLEANUP_SIZE = 10_000;

  private final Clock clock;

  private final ConcurrentHashMap<String, Attempts> attempts = new ConcurrentHashMap<>();

  /** Counts the attempt before the password is checked, so parallel guesses are all counted. */
  void begin(String client) {
    Instant now = clock.instant();
    if (attempts.size() > CLEANUP_SIZE)
      attempts.values().removeIf(previous -> previous.expired(now));
    var current =
        attempts.compute(
            client,
            (key, previous) ->
                previous == null || previous.expired(now)
                    ? new Attempts(1, now.plus(WINDOW))
                    : previous.next());
    if (current.count() <= MAX_ATTEMPTS) return;
    if (current.count() == MAX_ATTEMPTS + 1)
      log.warn("로그인 시도가 {}회를 넘어 제한합니다. client={}", MAX_ATTEMPTS, client);
    throw new LoginAttemptsExceededException(Duration.between(now, current.until()));
  }

  void succeeded(String client) {
    attempts.remove(client);
  }

  private record Attempts(int count, Instant until) {
    boolean expired(Instant now) {
      return !now.isBefore(until);
    }

    /** Stops two past the limit: the first refusal is logged once and the count cannot overflow. */
    Attempts next() {
      return new Attempts(Math.min(count + 1, MAX_ATTEMPTS + 2), until);
    }
  }
}
