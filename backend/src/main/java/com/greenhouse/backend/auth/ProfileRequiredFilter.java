package com.greenhouse.backend.auth;

import com.greenhouse.backend.common.api.ErrorResponseWriter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * With profiles configured, a signed-in session must pick a profile before using the API, so no
 * record is kept under the shared account. Authentication endpoints stay open for picking it.
 */
final class ProfileRequiredFilter extends OncePerRequestFilter {

  private final AuthProfiles profiles;
  private final ErrorResponseWriter errorResponseWriter;

  ProfileRequiredFilter(AuthProfiles profiles, ErrorResponseWriter errorResponseWriter) {
    this.profiles = profiles;
    this.errorResponseWriter = errorResponseWriter;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {
    if (profiles.enabled() && needsProfile(request)) {
      var authentication = SecurityContextHolder.getContext().getAuthentication();
      if (authentication != null
          && authentication.isAuthenticated()
          && !(authentication instanceof AnonymousAuthenticationToken)
          && !(authentication instanceof ProfileAuthenticationToken)) {
        errorResponseWriter.write(
            response, HttpStatus.FORBIDDEN.value(), "PROFILE_REQUIRED", "사용할 프로필을 먼저 골라 주세요.");
        return;
      }
    }
    filterChain.doFilter(request, response);
  }

  private static boolean needsProfile(HttpServletRequest request) {
    String path = request.getRequestURI().substring(request.getContextPath().length());
    return path.startsWith("/api/") && !path.startsWith("/api/auth/");
  }
}
