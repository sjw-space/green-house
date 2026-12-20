package com.greenhouse.backend.auth;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;

/**
 * Parses {@code AUTH_ACCOUNTS}: one account per line or comma, {@code username:ROLE:bcrypt-hash}.
 * Only hashes are configured, so a leaked Secret does not reveal passwords. Errors name the entry
 * position, never its hash.
 */
final class ConfiguredAccounts {

  private static final Pattern USERNAME = Pattern.compile("[A-Za-z0-9._-]{1,50}");
  // Spring's BCryptPasswordEncoder accepts the 2a, 2b and 2y variants.
  private static final Pattern BCRYPT = Pattern.compile("\\$2[aby]\\$\\d{2}\\$[./A-Za-z0-9]{53}");

  private ConfiguredAccounts() {}

  static List<UserDetails> parse(String raw) {
    var accounts = new ArrayList<UserDetails>();
    var usernames = new HashSet<String>();
    int position = 0;
    for (String entry : raw.split("[,\\n]")) {
      String trimmed = entry.strip();
      if (trimmed.isEmpty()) continue;
      position++;
      String[] parts = trimmed.split(":", -1);
      if (parts.length != 3) throw invalid(position, "username:ROLE:bcrypt-hash 형식이 아닙니다");
      String username = parts[0].strip();
      String role = parts[1].strip();
      String hash = parts[2].strip();
      if (!USERNAME.matcher(username).matches())
        throw invalid(position, "사용자 이름은 영문·숫자·.·_·- 1~50자여야 합니다");
      if (!usernames.add(username)) throw invalid(position, "사용자 이름이 중복됩니다: " + username);
      if (!role.equals(AuthRole.ADMIN.name()) && !role.equals(AuthRole.WORKER.name()))
        throw invalid(position, "역할은 ADMIN 또는 WORKER여야 합니다");
      if (!BCRYPT.matcher(hash).matches()) throw invalid(position, "비밀번호는 bcrypt 해시여야 합니다");
      accounts.add(User.withUsername(username).password(hash).roles(role).build());
    }
    if (accounts.isEmpty()) throw new IllegalStateException("AUTH_ACCOUNTS에 계정이 없습니다.");
    return List.copyOf(accounts);
  }

  private static IllegalStateException invalid(int position, String reason) {
    return new IllegalStateException("AUTH_ACCOUNTS " + position + "번째 계정: " + reason + ".");
  }
}
