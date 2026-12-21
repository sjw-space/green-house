package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.notification.domain.PushSubscriptionEntity;
import com.greenhouse.backend.notification.dto.PushConfigResponse;
import com.greenhouse.backend.notification.dto.PushSubscriptionRequest;
import com.greenhouse.backend.notification.dto.PushTestResponse;
import com.greenhouse.backend.notification.repository.PushDeliveryRepository;
import com.greenhouse.backend.notification.repository.PushSubscriptionRepository;
import java.net.URI;
import java.net.URISyntaxException;
import java.time.Clock;
import java.util.Base64;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Browsers of signed-in users that receive Web Push. */
@Service
@RequiredArgsConstructor
public class PushSubscriptionService {

  private final PushSubscriptionRepository subscriptions;
  private final PushDeliveryRepository deliveries;
  private final PushDeliveryService delivery;
  private final PushProperties properties;
  private final Clock clock;

  public PushConfigResponse config() {
    return new PushConfigResponse(
        properties.enabled(),
        properties.vapidPublicKey(),
        properties.quietStart().toString(),
        properties.quietEnd().toString());
  }

  /**
   * Saves the browser's subscription for the user. Idempotent: the app calls it again on every
   * visit, so the server keeps the subscription even after the browser renewed it. A browser that
   * another account subscribed before moves to this user.
   */
  @Transactional
  public void subscribe(NotificationRecipient recipient, PushSubscriptionRequest request) {
    requireUsable(recipient);
    var endpoint = request.endpoint().strip();
    requireAllowedEndpoint(endpoint);
    var p256dh = request.keys().p256dh().strip();
    var auth = request.keys().auth().strip();
    requireKey(p256dh, 65, "p256dh");
    requireKey(auth, 16, "auth");
    var role = recipient.roles().stream().sorted().findFirst().orElseThrow();
    var now = TimeConfig.utcNow(clock);
    subscriptions
        .findByEndpoint(endpoint)
        .ifPresentOrElse(
            existing -> existing.assign(recipient.username(), role, p256dh, auth, now),
            () ->
                subscriptions.save(
                    new PushSubscriptionEntity(
                        recipient.username(), role, endpoint, p256dh, auth, now)));
  }

  /** Removes the user's subscription of this browser; removing an unknown one is not an error. */
  @Transactional
  public void unsubscribe(NotificationRecipient recipient, String endpoint) {
    if (recipient.anonymous()) return;
    subscriptions
        .findByEndpointAndUsername(endpoint.strip(), recipient.username())
        .ifPresent(
            subscription -> {
              deliveries.deleteBySubscription(subscription.getId());
              subscriptions.delete(subscription);
            });
  }

  /** Sends a test push to the user's devices now, ignoring quiet hours. */
  public PushTestResponse sendTest(NotificationRecipient recipient) {
    requireUsable(recipient);
    int count = subscriptions.findByUsernameOrderById(recipient.username()).size();
    return new PushTestResponse(count, delivery.sendTest(recipient.username()));
  }

  private void requireUsable(NotificationRecipient recipient) {
    if (!properties.enabled())
      throw new ConflictException("PUSH_DISABLED", "이 서버는 휴대폰 알림을 보내지 않습니다.");
    if (recipient.anonymous())
      throw new ConflictException("PUSH_ACCOUNT_REQUIRED", "로그인한 계정만 알림을 받을 수 있습니다.");
  }

  private void requireAllowedEndpoint(String endpoint) {
    URI uri;
    try {
      uri = new URI(endpoint);
    } catch (URISyntaxException exception) {
      throw new IllegalArgumentException("endpoint is not a URI");
    }
    if (!properties.allowsEndpoint(uri))
      throw new IllegalArgumentException("endpoint is not a known push service");
  }

  private static void requireKey(String value, int length, String name) {
    byte[] decoded;
    try {
      decoded = Base64.getUrlDecoder().decode(value);
    } catch (IllegalArgumentException exception) {
      throw new IllegalArgumentException(name + " is not base64url");
    }
    if (decoded.length != length) throw new IllegalArgumentException(name + " has a wrong length");
  }
}
