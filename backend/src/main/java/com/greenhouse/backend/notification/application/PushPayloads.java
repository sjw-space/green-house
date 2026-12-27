package com.greenhouse.backend.notification.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.greenhouse.backend.notification.domain.NotificationEventEntity;
import com.greenhouse.backend.notification.dto.NotificationResponse;
import com.greenhouse.backend.notification.dto.NotificationResponse.NotificationTargetResponse;
import java.util.Map;

/**
 * Push message bodies. A notification push carries the same item the notification API returns, so
 * the service worker renders it with the app's own wording; the server sends no display text.
 */
final class PushPayloads {

  private static final JsonMapper JSON =
      JsonMapper.builder()
          .findAndAddModules()
          .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
          .build();

  private PushPayloads() {}

  static byte[] notification(NotificationEventEntity event, NotificationTargetResponse target) {
    NotificationResponse item = NotificationResponses.of(event, false, target);
    return write(Map.of("kind", "notification", "notification", item));
  }

  static byte[] test() {
    return write(Map.of("kind", "test"));
  }

  private static byte[] write(Object body) {
    try {
      return JSON.writeValueAsBytes(body);
    } catch (JsonProcessingException exception) {
      throw new IllegalStateException("push payload could not be written", exception);
    }
  }
}
