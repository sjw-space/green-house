package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.notification.api.NotificationType;
import com.greenhouse.backend.notification.dto.PushPreferencesResponse;
import com.greenhouse.backend.notification.dto.PushTypePreference;
import com.greenhouse.backend.notification.repository.PushMutedTypeRepository;
import java.time.Clock;
import java.util.Arrays;
import java.util.HashSet;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Which notification types push to the user's devices. Applies to all of the user's devices and to
 * pushes already waiting (quiet hours, retries): they are checked when sent.
 */
@Service
@RequiredArgsConstructor
public class PushPreferenceService {

  private final PushMutedTypeRepository muted;
  private final Clock clock;

  @Transactional(readOnly = true)
  public PushPreferencesResponse preferences(NotificationRecipient recipient) {
    requireAccount(recipient);
    var mutedTypes = new HashSet<>(muted.findTypesOf(recipient.username()));
    return new PushPreferencesResponse(
        Arrays.stream(NotificationType.values())
            .filter(type -> recipient.roles().contains(type.recipientRole()))
            .map(type -> new PushTypePreference(type, !mutedTypes.contains(type)))
            .toList());
  }

  @Transactional
  public PushPreferencesResponse update(
      NotificationRecipient recipient, NotificationType type, boolean enabled) {
    requireAccount(recipient);
    if (!recipient.roles().contains(type.recipientRole()))
      throw new IllegalArgumentException("this account does not receive " + type);
    if (enabled) muted.unmute(recipient.username(), type);
    else muted.mute(recipient.username(), type.name(), TimeConfig.utcNow(clock));
    return preferences(recipient);
  }

  private static void requireAccount(NotificationRecipient recipient) {
    if (recipient.anonymous())
      throw new ConflictException("PUSH_ACCOUNT_REQUIRED", "로그인한 계정만 알림을 받을 수 있습니다.");
  }
}
