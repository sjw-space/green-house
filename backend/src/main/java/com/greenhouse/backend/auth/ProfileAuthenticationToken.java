package com.greenhouse.backend.auth;

import java.util.Collection;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;

/**
 * A signed-in session acting as a profile. The name is the profile id, so everything that records
 * the user (notification reads, push subscriptions, audit) records the person. Authorities stay
 * those of the shared account.
 */
public final class ProfileAuthenticationToken extends AbstractAuthenticationToken {

  private final AuthProfile profile;
  private final String account;

  ProfileAuthenticationToken(
      AuthProfile profile, String account, Collection<? extends GrantedAuthority> authorities) {
    super(authorities);
    this.profile = profile;
    this.account = account;
    setAuthenticated(true);
  }

  @Override
  public Object getCredentials() {
    return null;
  }

  @Override
  public Object getPrincipal() {
    return profile.id();
  }

  public AuthProfile profile() {
    return profile;
  }

  /** The shared account the session signed in with. */
  public String account() {
    return account;
  }
}
