package com.greenhouse.backend.notification.controller;

import com.greenhouse.backend.notification.application.NotificationRecipient;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;

/** The signed-in user as a notification recipient: name and account roles. */
final class Recipients {

  private static final String ROLE_PREFIX = "ROLE_";

  private Recipients() {}

  static NotificationRecipient of(Authentication authentication) {
    if (authentication == null
        || !authentication.isAuthenticated()
        || authentication instanceof AnonymousAuthenticationToken)
      return new NotificationRecipient(null, Set.of());
    var roles =
        authentication.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .filter(authority -> authority != null && authority.startsWith(ROLE_PREFIX))
            .map(authority -> authority.substring(ROLE_PREFIX.length()))
            .collect(Collectors.toUnmodifiableSet());
    return new NotificationRecipient(authentication.getName(), roles);
  }
}
