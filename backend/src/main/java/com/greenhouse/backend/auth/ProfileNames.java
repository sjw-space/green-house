package com.greenhouse.backend.auth;

import com.greenhouse.backend.audit.application.AuditEventWriter;
import com.greenhouse.backend.audit.domain.AuditAction;
import com.greenhouse.backend.audit.domain.AuditSource;
import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The display names in use: the one chosen in the app, or else the configured one. Which profiles
 * exist stays with {@link AuthProfiles}.
 */
@Service
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@RequiredArgsConstructor
public class ProfileNames {

  private final AuthProfiles profiles;
  private final AuthProfileNameRepository names;
  private final AuditEventWriter audit;
  private final Clock clock;

  /** The configured profiles in order, with their current names. */
  @Transactional(readOnly = true)
  public List<AuthProfile> all() {
    var chosen = chosen();
    return profiles.all().stream()
        .map(profile -> new AuthProfile(profile.id(), nameOf(profile, chosen)))
        .toList();
  }

  @Transactional(readOnly = true)
  public String of(AuthProfile profile) {
    return names
        .findByProfileId(profile.id())
        .map(AuthProfileName::getDisplayName)
        .orElse(profile.displayName());
  }

  /** People tell profiles apart by name only, so a name in use by another profile is refused. */
  @Transactional
  public void rename(String profileId, String displayName) {
    var profile =
        profiles.find(profileId).orElseThrow(() -> new NotFoundException("프로필을 찾을 수 없습니다."));
    String name = displayName.strip();
    var chosen = chosen();
    String before = nameOf(profile, chosen);
    if (before.equals(name)) return;
    boolean taken =
        profiles.all().stream()
            .filter(other -> !other.id().equals(profileId))
            .anyMatch(other -> nameOf(other, chosen).equals(name));
    if (taken) throw nameTaken();

    names.releaseUnconfigured(name, profiles.all().stream().map(AuthProfile::id).toList());
    var row = chosen.getOrDefault(profileId, new AuthProfileName(profileId));
    row.rename(name, TimeConfig.utcNow(clock));
    try {
      names.saveAndFlush(row);
    } catch (DataIntegrityViolationException exception) {
      // Someone else took the name after the check above.
      throw nameTaken();
    }
    audit.record(
        AuditAction.UPDATED,
        AuditSource.PROFILE_MANAGEMENT,
        "AUTH_PROFILE",
        row.getId(),
        Map.of("displayName", before),
        Map.of("displayName", name),
        Map.of());
  }

  private Map<String, AuthProfileName> chosen() {
    return names.findByProfileIdIn(profiles.all().stream().map(AuthProfile::id).toList()).stream()
        .collect(Collectors.toMap(AuthProfileName::getProfileId, Function.identity()));
  }

  private static String nameOf(AuthProfile profile, Map<String, AuthProfileName> chosen) {
    var row = chosen.get(profile.id());
    return row == null ? profile.displayName() : row.getDisplayName();
  }

  private static ConflictException nameTaken() {
    return new ConflictException("PROFILE_NAME_TAKEN", "이미 있는 이름입니다. 다른 이름을 적어 주세요.");
  }
}
