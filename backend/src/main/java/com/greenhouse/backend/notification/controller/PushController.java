package com.greenhouse.backend.notification.controller;

import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.notification.api.NotificationType;
import com.greenhouse.backend.notification.application.PushPreferenceService;
import com.greenhouse.backend.notification.application.PushSubscriptionService;
import com.greenhouse.backend.notification.dto.PushConfigResponse;
import com.greenhouse.backend.notification.dto.PushPreferenceRequest;
import com.greenhouse.backend.notification.dto.PushPreferencesResponse;
import com.greenhouse.backend.notification.dto.PushSubscriptionRequest;
import com.greenhouse.backend.notification.dto.PushTestResponse;
import com.greenhouse.backend.notification.dto.PushUnsubscribeRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Web Push subscriptions of the signed-in user's browsers and the types they receive. */
@RestController
@RequestMapping("/api/push")
@RequiredArgsConstructor
public class PushController {

  private final PushSubscriptionService subscriptions;
  private final PushPreferenceService preferences;

  @GetMapping("/config")
  public ApiResponse<PushConfigResponse> config() {
    return ApiResponse.ok(subscriptions.config());
  }

  @PutMapping("/subscriptions")
  public ApiResponse<PushConfigResponse> subscribe(
      @Valid @RequestBody PushSubscriptionRequest request, Authentication authentication) {
    subscriptions.subscribe(Recipients.of(authentication), request);
    return ApiResponse.ok(subscriptions.config());
  }

  @PostMapping("/subscriptions/remove")
  public ApiResponse<PushConfigResponse> unsubscribe(
      @Valid @RequestBody PushUnsubscribeRequest request, Authentication authentication) {
    subscriptions.unsubscribe(Recipients.of(authentication), request.endpoint());
    return ApiResponse.ok(subscriptions.config());
  }

  @GetMapping("/preferences")
  public ApiResponse<PushPreferencesResponse> preferences(Authentication authentication) {
    return ApiResponse.ok(preferences.preferences(Recipients.of(authentication)));
  }

  @PutMapping("/preferences/{type}")
  public ApiResponse<PushPreferencesResponse> updatePreference(
      @PathVariable NotificationType type,
      @Valid @RequestBody PushPreferenceRequest request,
      Authentication authentication) {
    return ApiResponse.ok(
        preferences.update(Recipients.of(authentication), type, request.enabled()));
  }

  @PostMapping("/test")
  public ApiResponse<PushTestResponse> test(Authentication authentication) {
    return ApiResponse.ok(subscriptions.sendTest(Recipients.of(authentication)));
  }
}
