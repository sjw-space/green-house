package com.greenhouse.backend.auth;

import com.greenhouse.backend.auth.dto.AuthProfileResponse;
import com.greenhouse.backend.auth.dto.AuthenticatedUserResponse;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@RequiredArgsConstructor
public class AuthService {

  private final AuthenticationManager authenticationManager;

  private final SessionCookieWriter sessionCookieWriter;

  private final AuthProfiles profiles;

  private final ProfileNames profileNames;

  private final LoginAttemptLimiter loginAttempts;

  public AuthenticatedUserResponse login(
      String username, String password, HttpServletRequest request, HttpServletResponse response) {
    String client = request.getRemoteAddr();
    loginAttempts.begin(client);
    Authentication authentication =
        authenticationManager.authenticate(
            new UsernamePasswordAuthenticationToken(username, password));
    loginAttempts.succeeded(client);
    store(authentication, request.getSession(true), response);
    return toResponse(authentication);
  }

  public AuthenticatedUserResponse currentUser(Authentication authentication) {
    if (!signedIn(authentication)) return null;
    return toResponse(authentication);
  }

  public List<AuthProfileResponse> profiles() {
    return profileNames.all().stream()
        .map(profile -> new AuthProfileResponse(profile.id(), profile.displayName()))
        .toList();
  }

  /**
   * Acts as {@code profileId} from now on in this session; switching keeps the shared account and
   * its roles. The session id changes because the user changes.
   */
  public AuthenticatedUserResponse selectProfile(
      String profileId, HttpServletRequest request, HttpServletResponse response) {
    var current = SecurityContextHolder.getContext().getAuthentication();
    HttpSession session = request.getSession(false);
    if (!signedIn(current) || session == null)
      throw new ConflictException("PROFILE_UNAVAILABLE", "로그인한 뒤 프로필을 고를 수 있습니다.");
    var profile =
        profiles.find(profileId).orElseThrow(() -> new NotFoundException("프로필을 찾을 수 없습니다."));
    String account =
        current instanceof ProfileAuthenticationToken chosen ? chosen.account() : current.getName();
    var authentication = new ProfileAuthenticationToken(profile, account, current.getAuthorities());
    request.changeSessionId();
    store(authentication, session, response);
    return toResponse(authentication);
  }

  /** Renames the profile this session acts as; there is no way to rename another one. */
  public AuthenticatedUserResponse renameProfile(
      Authentication authentication, String displayName) {
    if (!(authentication instanceof ProfileAuthenticationToken chosen))
      throw new ConflictException("PROFILE_UNAVAILABLE", "프로필을 고른 뒤 이름을 바꿀 수 있습니다.");
    profileNames.rename(chosen.getName(), displayName);
    return toResponse(chosen);
  }

  public void logout(HttpServletRequest request, HttpServletResponse response) {
    HttpSession session = request.getSession(false);
    if (session != null) session.invalidate();
    SecurityContextHolder.clearContext();
    sessionCookieWriter.expire(response);
  }

  private void store(
      Authentication authentication, HttpSession session, HttpServletResponse response) {
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(authentication);
    SecurityContextHolder.setContext(context);
    session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
    sessionCookieWriter.refresh(session, response);
  }

  private static boolean signedIn(Authentication authentication) {
    return authentication != null
        && authentication.isAuthenticated()
        && !(authentication instanceof AnonymousAuthenticationToken);
  }

  private AuthenticatedUserResponse toResponse(Authentication authentication) {
    AuthRole role =
        authentication.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .filter(authority -> authority.startsWith("ROLE_"))
            .map(authority -> AuthRole.valueOf(authority.substring("ROLE_".length())))
            .findFirst()
            .orElse(AuthRole.WORKER);
    if (authentication instanceof ProfileAuthenticationToken chosen) {
      return new AuthenticatedUserResponse(
          chosen.getName(), profileNames.of(chosen.profile()), role, false);
    }
    boolean profileRequired = profiles.enabled() && role != AuthRole.DEMO;
    return new AuthenticatedUserResponse(authentication.getName(), null, role, profileRequired);
  }
}
