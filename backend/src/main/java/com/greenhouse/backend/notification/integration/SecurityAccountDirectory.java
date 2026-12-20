package com.greenhouse.backend.notification.integration;

import com.greenhouse.backend.notification.application.port.out.AccountDirectory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Component;

/** Reads the accounts Spring Security signs in with. */
@Component
public class SecurityAccountDirectory implements AccountDirectory {

  private final ObjectProvider<UserDetailsService> users;

  public SecurityAccountDirectory(ObjectProvider<UserDetailsService> users) {
    this.users = users;
  }

  @Override
  public boolean holds(String username, String role) {
    var service = users.getIfAvailable();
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
