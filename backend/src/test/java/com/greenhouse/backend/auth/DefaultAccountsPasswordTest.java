package com.greenhouse.backend.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.demo.DemoProperties;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;

class DefaultAccountsPasswordTest {

  private static final String CHANGED = "a-password-of-its-own";

  @ParameterizedTest
  @ValueSource(strings = {"", " ", "admin", "worker", "change-me"})
  void refusesToStartWithAKnownPasswordOutsideDev(String known) {
    assertThatThrownBy(() -> start("prod", true, false, known, CHANGED))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("ADMIN_PASSWORD");
    assertThatThrownBy(() -> start("prod", true, false, CHANGED, known))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("WORKER_PASSWORD");
  }

  @Test
  void startsWithChangedPasswordsOrWhereTheyAreNotUsed() {
    assertThatCode(() -> start("prod", true, false, CHANGED, CHANGED)).doesNotThrowAnyException();
    assertThatCode(() -> start("dev", true, false, "admin", "worker")).doesNotThrowAnyException();
    assertThatCode(() -> start("prod", false, false, "admin", "worker")).doesNotThrowAnyException();
    assertThatCode(() -> start("prod", true, true, "admin", "worker")).doesNotThrowAnyException();
  }

  private static void start(
      String environment, boolean auth, boolean demo, String admin, String worker) {
    new DefaultAccountsAutoConfiguration()
        .userDetailsService(
            new AuthProperties(
                auth, Duration.ofDays(7), true, "admin", admin, "worker", worker, ""),
            new DemoProperties(demo, "demo", 1, 1, 1, 1),
            PasswordEncoderFactories.createDelegatingPasswordEncoder(),
            environment);
  }
}
