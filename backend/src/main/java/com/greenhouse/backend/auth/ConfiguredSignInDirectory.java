package com.greenhouse.backend.auth;

import com.greenhouse.backend.common.application.SignInDirectory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Component;

/**
 * With profiles, a user is a configured profile; its role comes from the shared account at sign-in
 * and is not checked again. Without profiles, a user is a sign-in account with that role.
 */
@Component
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
public class ConfiguredSignInDirectory implements SignInDirectory {

  private final AuthProfiles profiles;
  private final ObjectProvider<UserDetailsService> accounts;

  public ConfiguredSignInDirectory(
      AuthProfiles profiles, ObjectProvider<UserDetailsService> accounts) {
    this.profiles = profiles;
    this.accounts = accounts;
  }

  @Override
  public boolean holds(String username, String role) {
    if (profiles.enabled()) return profiles.find(username).isPresent();
    var service = accounts.getIfAvailable();
    if (service == null) return true;
    try {
      String authority = "ROLE_" + role;
      return service.loadUserByUsername(username).getAuthorities().stream()
          .anyMatch(granted -> authority.equals(granted.getAuthority()));
    } catch (UsernameNotFoundException exception) {
      return false;
    }
  }
}
