package com.greenhouse.backend.auth;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.stereotype.Component;

/**
 * Profiles from {@code AUTH_PROFILES}: one per line or comma, {@code id:display name}. After
 * signing in with a shared account, each person picks their profile and acts as it. Without
 * profiles the signed-in account is the user. The names here are the first ones: {@link
 * ProfileNames} has what people changed them to. Errors name the entry position.
 */
@Component
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
public class AuthProfiles {

  private static final Pattern ID = Pattern.compile("[a-z0-9][a-z0-9._-]{0,29}");

  private final List<AuthProfile> profiles;

  public AuthProfiles(AuthProperties properties) {
    this.profiles = parse(properties.profiles());
  }

  static List<AuthProfile> parse(String raw) {
    if (raw == null || raw.isBlank()) return List.of();
    var profiles = new ArrayList<AuthProfile>();
    var ids = new HashSet<String>();
    int position = 0;
    for (String entry : raw.split("[,\\n]")) {
      String trimmed = entry.strip();
      if (trimmed.isEmpty()) continue;
      position++;
      int separator = trimmed.indexOf(':');
      if (separator < 0) throw invalid(position, "id:표시 이름 형식이 아닙니다");
      String id = trimmed.substring(0, separator).strip();
      String displayName = trimmed.substring(separator + 1).strip();
      if (!ID.matcher(id).matches())
        throw invalid(position, "id는 영문 소문자·숫자로 시작하는 소문자·숫자·.·_·- 1~30자여야 합니다");
      if (displayName.isEmpty() || displayName.length() > AuthProfile.MAX_DISPLAY_NAME)
        throw invalid(position, "표시 이름은 1~" + AuthProfile.MAX_DISPLAY_NAME + "자여야 합니다");
      if (!ids.add(id)) throw invalid(position, "id가 중복됩니다: " + id);
      profiles.add(new AuthProfile(id, displayName));
    }
    return List.copyOf(profiles);
  }

  public boolean enabled() {
    return !profiles.isEmpty();
  }

  public List<AuthProfile> all() {
    return profiles;
  }

  public Optional<AuthProfile> find(String id) {
    return profiles.stream().filter(profile -> profile.id().equals(id)).findFirst();
  }

  private static IllegalStateException invalid(int position, String reason) {
    return new IllegalStateException("AUTH_PROFILES " + position + "번째 프로필: " + reason + ".");
  }
}
