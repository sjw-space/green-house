package com.greenhouse.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class LoginAttemptLimiterTest {

  private final MovingClock clock = new MovingClock();
  private final LoginAttemptLimiter limiter = new LoginAttemptLimiter(clock);

  @Test
  void refusesUntilTheWindowOfTheFirstAttemptEnds() {
    attempt("a", LoginAttemptLimiter.MAX_ATTEMPTS);
    clock.advance(Duration.ofMinutes(4));

    var refused =
        catchThrowableOfType(LoginAttemptsExceededException.class, () -> limiter.begin("a"));
    assertThat(refused.getRetryAfter()).isEqualTo(Duration.ofMinutes(6));

    clock.advance(Duration.ofMinutes(6));
    assertThatCode(() -> limiter.begin("a")).doesNotThrowAnyException();
  }

  @Test
  void aSuccessStartsOverAndOtherAddressesAreCountedApart() {
    attempt("a", LoginAttemptLimiter.MAX_ATTEMPTS);
    attempt("b", LoginAttemptLimiter.MAX_ATTEMPTS);
    limiter.succeeded("a");

    assertThatCode(() -> attempt("a", LoginAttemptLimiter.MAX_ATTEMPTS)).doesNotThrowAnyException();
    assertThat(catchThrowableOfType(LoginAttemptsExceededException.class, () -> limiter.begin("b")))
        .isNotNull();
  }

  @Test
  void parallelGuessesCannotPassTogether() {
    var allowed = new AtomicInteger();
    IntStream.range(0, 200)
        .parallel()
        .forEach(
            ignored -> {
              try {
                limiter.begin("a");
                allowed.incrementAndGet();
              } catch (LoginAttemptsExceededException refused) {
                // Counted by its absence.
              }
            });

    assertThat(allowed).hasValue(LoginAttemptLimiter.MAX_ATTEMPTS);
  }

  private void attempt(String client, int times) {
    for (int i = 0; i < times; i++) limiter.begin(client);
  }

  private static final class MovingClock extends Clock {
    private Instant now = Instant.parse("2026-12-30T00:00:00Z");

    void advance(Duration duration) {
      now = now.plus(duration);
    }

    @Override
    public Instant instant() {
      return now;
    }

    @Override
    public ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
      return this;
    }
  }
}
