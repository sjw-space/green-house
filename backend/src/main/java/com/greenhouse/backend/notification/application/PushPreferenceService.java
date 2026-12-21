package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import com.greenhouse.backend.notification.dto.PushPreferencesResponse;
import com.greenhouse.backend.notification.dto.PushTypePreference;
import com.greenhouse.backend.notification.repository.PushMutedTypeRepository;
import java.time.Clock;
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

  private final NotificationTypeRegistry types;
  private final PushMutedTypeRepository muted;
  private final Clock clock;

  @Transactional(readOnly = true)
  public PushPreferencesResponse preferences(NotificationRecipient recipient) {
    requireAccount(recipient);
    var mutedTypes = new HashSet<>(muted.findTypesOf(recipient.username()));
    return new PushPreferencesResponse(
        types.all().stream()
            .filter(type -> receives(recipient, type))
            .map(type -> new PushTypePreference(type.code(), !mutedTypes.contains(type.code())))
            .toList());
  }

  @Transactional
  public PushPreferencesResponse update(
      NotificationRecipient recipient, String code, boolean enabled) {
    requireAccount(recipient);
    var type =
        types
            .find(code)
            .filter(found -> receives(recipient, found))
            .orElseThrow(
                () -> new IllegalArgumentException("this account does not receive " + code));
    if (enabled) muted.unmute(recipient.username(), type.code());
    else muted.mute(recipient.username(), type.code(), TimeConfig.utcNow(clock));
    return preferences(recipient);
  }

  /** Role types reach everyone with the role; person types may reach anyone. */
  private static boolean receives(
      NotificationRecipient recipient, NotificationTypeDefinition type) {
    return type.audience().isPerson() || recipient.roles().contains(type.audience().role());
  }

  private static void requireAccount(NotificationRecipient recipient) {
    if (recipient.anonymous())
      throw new ConflictException("PUSH_ACCOUNT_REQUIRED", "로그인한 계정만 알림을 받을 수 있습니다.");
  }
}
