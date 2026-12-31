package com.greenhouse.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;

class SessionCookieWriterTest {

  @Test
  void marksTheCookieSecureOnlyWhenConfigured() {
    assertThat(cookies(true)).allMatch(cookie -> cookie.contains("; Secure"));
    assertThat(cookies(false)).noneMatch(cookie -> cookie.contains("Secure"));
  }

  private static Iterable<String> cookies(boolean secure) {
    var writer =
        new SessionCookieWriter(
            new AuthProperties(true, Duration.ofDays(7), secure, "admin", "x", "worker", "x", ""));
    var response = new MockHttpServletResponse();
    writer.refresh(new MockHttpSession(), response);
    writer.expire(response);
    assertThat(response.getHeaders("Set-Cookie")).hasSize(2);
    return response.getHeaders("Set-Cookie");
  }
}
