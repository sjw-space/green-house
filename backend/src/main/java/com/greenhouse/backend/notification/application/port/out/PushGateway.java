package com.greenhouse.backend.notification.application.port.out;

import java.time.Duration;

/**
 * Sends one encrypted Web Push message to a push service. Called outside database transactions;
 * implementations classify the push service's answer and never throw for an HTTP outcome.
 */
public interface PushGateway {

  PushResult send(PushTarget target, byte[] payload, PushOptions options);

  /** The browser subscription: push service endpoint and its encryption keys (base64url). */
  record PushTarget(String endpoint, String p256dh, String auth) {}

  /**
   * @param ttl how long the push service keeps an undelivered message
   * @param urgency {@code high} or {@code normal}
   * @param topic replaces an undelivered message with the same topic (base64url, at most 32)
   */
  record PushOptions(Duration ttl, String urgency, String topic) {}

  record PushResult(Outcome outcome, String detail) {

    public enum Outcome {
      /** Accepted by the push service. */
      DELIVERED,
      /** The subscription expired or was revoked; forget it. */
      GONE,
      /** Rejected for good, e.g. a bad request or VAPID mismatch. */
      REJECTED,
      /** Throttled, a server error or a network failure; try again later. */
      RETRY
    }
  }
}
