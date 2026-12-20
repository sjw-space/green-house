package com.greenhouse.backend.notification.controller;

import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.common.api.PageResponse;
import com.greenhouse.backend.notification.application.NotificationQueryService;
import com.greenhouse.backend.notification.application.NotificationReadService;
import com.greenhouse.backend.notification.application.NotificationRecipient;
import com.greenhouse.backend.notification.dto.NotificationReadAllRequest;
import com.greenhouse.backend.notification.dto.NotificationResponse;
import com.greenhouse.backend.notification.dto.NotificationSummaryResponse;
import jakarta.validation.Valid;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in user's notifications. Other users' read marks are never visible. */
@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

  private static final String ROLE_PREFIX = "ROLE_";
  private final NotificationQueryService queries;
  private final NotificationReadService reads;

  @GetMapping
  public ApiResponse<PageResponse<NotificationResponse>> list(
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size,
      @RequestParam(defaultValue = "false") boolean unreadOnly,
      Authentication authentication) {
    return ApiResponse.ok(queries.list(recipient(authentication), page, size, unreadOnly));
  }

  @GetMapping("/summary")
  public ApiResponse<NotificationSummaryResponse> summary(Authentication authentication) {
    return ApiResponse.ok(queries.summary(recipient(authentication)));
  }

  @PostMapping("/{id}/read")
  public ApiResponse<NotificationResponse> markRead(
      @PathVariable long id, Authentication authentication) {
    return ApiResponse.ok(reads.markRead(recipient(authentication), id));
  }

  @PostMapping("/read-all")
  public ApiResponse<NotificationSummaryResponse> markAllRead(
      @Valid @RequestBody NotificationReadAllRequest request, Authentication authentication) {
    return ApiResponse.ok(reads.markAllRead(recipient(authentication), request.upToId()));
  }

  private static NotificationRecipient recipient(Authentication authentication) {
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
