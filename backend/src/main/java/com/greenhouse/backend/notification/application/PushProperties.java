package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import java.net.URI;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Locale;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Web Push settings. Push is off until all three VAPID values are set; the demo leaves them unset.
 *
 * @param vapidPublicKey uncompressed P-256 public key, base64url (browsers subscribe with it)
 * @param vapidPrivateKey the matching private scalar, base64url
 * @param vapidSubject contact the push services may use, {@code mailto:} or {@code https:}
 * @param quietStart farm-time start of quiet hours; pushes due then wait until {@code quietEnd}
 * @param quietEnd farm-time end of quiet hours; equal to {@code quietStart} disables them
 * @param endpointHosts push service hosts (and their subdomains) a subscription may point at, so
 *     the server never posts to an arbitrary URL
 */
@ConfigurationProperties(prefix = "notification.push")
public record PushProperties(
    String vapidPublicKey,
    String vapidPrivateKey,
    String vapidSubject,
    LocalTime quietStart,
    LocalTime quietEnd,
    List<String> endpointHosts) {

  static final List<String> DEFAULT_ENDPOINT_HOSTS =
      List.of(
          "fcm.googleapis.com",
          "push.apple.com",
          "push.services.mozilla.com",
          "notify.windows.com");

  public PushProperties {
    vapidPublicKey = blankToNull(vapidPublicKey);
    vapidPrivateKey = blankToNull(vapidPrivateKey);
    vapidSubject = blankToNull(vapidSubject);
    int configured =
        (vapidPublicKey == null ? 0 : 1)
            + (vapidPrivateKey == null ? 0 : 1)
            + (vapidSubject == null ? 0 : 1);
    if (configured != 0 && configured != 3)
      throw new IllegalStateException(
          "notification.push needs vapid-public-key, vapid-private-key and vapid-subject together.");
    if (vapidSubject != null
        && !vapidSubject.startsWith("mailto:")
        && !vapidSubject.startsWith("https://"))
      throw new IllegalStateException("notification.push.vapid-subject must be mailto: or https:.");
    if (quietStart == null) quietStart = LocalTime.of(22, 0);
    if (quietEnd == null) quietEnd = LocalTime.of(7, 0);
    endpointHosts =
        endpointHosts == null || endpointHosts.isEmpty()
            ? DEFAULT_ENDPOINT_HOSTS
            : endpointHosts.stream().map(host -> host.strip().toLowerCase(Locale.ROOT)).toList();
  }

  public boolean enabled() {
    return vapidPublicKey != null;
  }

  /** When a push due at {@code now} may be sent: now, or the end of the quiet hours (UTC). */
  LocalDateTime releaseAt(Instant now) {
    ZonedDateTime farmNow = now.atZone(TimeConfig.FARM_TIME_ZONE);
    LocalTime time = farmNow.toLocalTime();
    boolean quiet =
        quietStart.isBefore(quietEnd)
            ? !time.isBefore(quietStart) && time.isBefore(quietEnd)
            : quietStart.isAfter(quietEnd)
                && (!time.isBefore(quietStart) || time.isBefore(quietEnd));
    if (!quiet) return LocalDateTime.ofInstant(now, TimeConfig.STORAGE_TIME_ZONE);
    var release = farmNow.toLocalDate().atTime(quietEnd).atZone(TimeConfig.FARM_TIME_ZONE);
    if (!release.isAfter(farmNow)) release = release.plusDays(1);
    return LocalDateTime.ofInstant(release.toInstant(), TimeConfig.STORAGE_TIME_ZONE);
  }

  boolean allowsEndpoint(URI endpoint) {
    if (!"https".equals(endpoint.getScheme()) || endpoint.getHost() == null) return false;
    String host = endpoint.getHost().toLowerCase(Locale.ROOT);
    return endpointHosts.stream()
        .anyMatch(allowed -> host.equals(allowed) || host.endsWith("." + allowed));
  }

  private static String blankToNull(String value) {
    return value == null || value.isBlank() ? null : value.strip();
  }
}
