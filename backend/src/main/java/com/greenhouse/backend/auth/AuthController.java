package com.greenhouse.backend.auth;

import com.greenhouse.backend.auth.dto.ApplicationContextResponse;
import com.greenhouse.backend.auth.dto.AuthProfileResponse;
import com.greenhouse.backend.auth.dto.AuthenticatedUserResponse;
import com.greenhouse.backend.auth.dto.LoginRequest;
import com.greenhouse.backend.auth.dto.ProfileNameRequest;
import com.greenhouse.backend.auth.dto.ProfileSelectRequest;
import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.common.api.ErrorResponse;
import com.greenhouse.backend.common.config.TimeConfig;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.time.Clock;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

  private final AuthService authService;

  private final Clock clock;

  @GetMapping("/context")
  public ApiResponse<ApplicationContextResponse> context() {
    return ApiResponse.ok(
        new ApplicationContextResponse(
            TimeConfig.farmToday(clock), TimeConfig.FARM_TIME_ZONE.getId()));
  }

  @PostMapping("/login")
  public ApiResponse<AuthenticatedUserResponse> login(
      @Valid @RequestBody LoginRequest request,
      HttpServletRequest servletRequest,
      HttpServletResponse response) {
    return ApiResponse.ok(
        authService.login(request.username(), request.password(), servletRequest, response));
  }

  @GetMapping("/me")
  public ApiResponse<AuthenticatedUserResponse> me(Authentication authentication) {
    return ApiResponse.ok(authService.currentUser(authentication));
  }

  /** Profiles to pick after signing in; empty when the signed-in account is the user. */
  @GetMapping("/profiles")
  public ApiResponse<List<AuthProfileResponse>> profiles() {
    return ApiResponse.ok(authService.profiles());
  }

  @PutMapping("/profile")
  public ApiResponse<AuthenticatedUserResponse> selectProfile(
      @Valid @RequestBody ProfileSelectRequest request,
      HttpServletRequest servletRequest,
      HttpServletResponse response) {
    return ApiResponse.ok(authService.selectProfile(request.profileId(), servletRequest, response));
  }

  /** Changes the display name of the profile in use. */
  @PutMapping("/profile/name")
  public ApiResponse<AuthenticatedUserResponse> renameProfile(
      @Valid @RequestBody ProfileNameRequest request, Authentication authentication) {
    return ApiResponse.ok(authService.renameProfile(authentication, request.displayName()));
  }

  @PostMapping("/logout")
  public ApiResponse<Void> logout(HttpServletRequest request, HttpServletResponse response) {
    authService.logout(request, response);
    return ApiResponse.ok(null);
  }

  @ExceptionHandler(LoginAttemptsExceededException.class)
  ResponseEntity<ErrorResponse> handleLoginAttemptsExceeded(
      LoginAttemptsExceededException exception) {
    long seconds = Math.max(1, exception.getRetryAfter().toSeconds());
    return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
        .header(HttpHeaders.RETRY_AFTER, String.valueOf(seconds))
        .body(
            ErrorResponse.of(
                "LOGIN_ATTEMPTS_EXCEEDED",
                "로그인 시도가 너무 많습니다. %d분 뒤에 다시 시도해 주세요.".formatted((seconds + 59) / 60),
                List.of()));
  }
}
