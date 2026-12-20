package com.greenhouse.backend.notification.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class PushPropertiesTest {

  private static final PushProperties ENABLED =
      new PushProperties("public", "private", "mailto:ops@example.invalid", null, null, null);

  @Test
  void isOffUntilAllVapidValuesAreSet() {
    assertThat(new PushProperties(null, " ", "", null, null, null).enabled()).isFalse();
    assertThat(ENABLED.enabled()).isTrue();
    assertThatThrownBy(() -> new PushProperties("public", null, null, null, null, null))
        .isInstanceOf(IllegalStateException.class);
    assertThatThrownBy(() -> new PushProperties("public", "private", "ops", null, null, null))
        .isInstanceOf(IllegalStateException.class);
  }

  @Test
  void holdsPushesDuringFarmQuietHours() {
    // 22:00-07:00 Asia/Seoul is 13:00-22:00 UTC.
    assertThat(ENABLED.releaseAt(Instant.parse("2026-12-20T12:59:00Z")))
        .isEqualTo(LocalDateTime.parse("2026-12-20T12:59:00"));
    assertThat(ENABLED.releaseAt(Instant.parse("2026-12-20T13:00:00Z")))
        .isEqualTo(LocalDateTime.parse("2026-12-20T22:00:00"));
    // 06:59 farm time on the next day still waits until 07:00 that day.
    assertThat(ENABLED.releaseAt(Instant.parse("2026-12-20T21:59:00Z")))
        .isEqualTo(LocalDateTime.parse("2026-12-20T22:00:00"));
    assertThat(ENABLED.releaseAt(Instant.parse("2026-12-20T22:00:00Z")))
        .isEqualTo(LocalDateTime.parse("2026-12-20T22:00:00"));

    var daytimeQuiet =
        new PushProperties(
            "p", "q", "mailto:x@example.invalid", LocalTime.of(12, 0), LocalTime.of(13, 0), null);
    assertThat(daytimeQuiet.releaseAt(Instant.parse("2026-12-20T03:30:00Z")))
        .isEqualTo(LocalDateTime.parse("2026-12-20T04:00:00"));
    var noQuiet =
        new PushProperties(
            "p", "q", "mailto:x@example.invalid", LocalTime.of(7, 0), LocalTime.of(7, 0), null);
    assertThat(noQuiet.releaseAt(Instant.parse("2026-12-20T15:00:00Z")))
        .isEqualTo(LocalDateTime.parse("2026-12-20T15:00:00"));
  }

  @Test
  void acceptsOnlyHttpsEndpointsOfKnownPushServices() {
    assertThat(ENABLED.allowsEndpoint(URI.create("https://fcm.googleapis.com/fcm/send/a")))
        .isTrue();
    assertThat(ENABLED.allowsEndpoint(URI.create("https://web.push.apple.com/QG/a"))).isTrue();
    assertThat(ENABLED.allowsEndpoint(URI.create("https://updates.push.services.mozilla.com/a")))
        .isTrue();
    assertThat(ENABLED.allowsEndpoint(URI.create("http://fcm.googleapis.com/a"))).isFalse();
    assertThat(ENABLED.allowsEndpoint(URI.create("https://evilfcm.googleapis.com.example/a")))
        .isFalse();
    assertThat(ENABLED.allowsEndpoint(URI.create("https://notfcm.googleapis.com.evil/a")))
        .isFalse();
    assertThat(ENABLED.allowsEndpoint(URI.create("https://localhost/a"))).isFalse();
    var custom =
        new PushProperties("p", "q", "mailto:x@example.invalid", null, null, List.of("Push.Test"));
    assertThat(custom.allowsEndpoint(URI.create("https://a.push.test/x"))).isTrue();
  }
}
