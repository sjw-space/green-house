package com.greenhouse.backend.notification.controller;

import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.common.api.PageResponse;
import com.greenhouse.backend.notification.application.NotificationQueryService;
import com.greenhouse.backend.notification.application.NotificationReadService;
import com.greenhouse.backend.notification.dto.NotificationReadAllRequest;
import com.greenhouse.backend.notification.dto.NotificationResponse;
import com.greenhouse.backend.notification.dto.NotificationSummaryResponse;
import com.greenhouse.backend.notification.dto.NotificationTargetStateResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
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

  private final NotificationQueryService queries;
  private final NotificationReadService reads;

  @GetMapping
  public ApiResponse<PageResponse<NotificationResponse>> list(
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size,
      @RequestParam(defaultValue = "false") boolean unreadOnly,
      Authentication authentication) {
    return ApiResponse.ok(queries.list(Recipients.of(authentication), page, size, unreadOnly));
  }

  @GetMapping("/summary")
  public ApiResponse<NotificationSummaryResponse> summary(Authentication authentication) {
    return ApiResponse.ok(queries.summary(Recipients.of(authentication)));
  }

  /** One notification, for its detail screen. Not a recipient: 404. */
  @GetMapping("/{id}")
  public ApiResponse<NotificationResponse> notification(
      @PathVariable long id, Authentication authentication) {
    return ApiResponse.ok(queries.get(Recipients.of(authentication), id));
  }

  /**
   * Every target of one notification (at most 200) with its state now and facts to show it by. Not
   * a recipient: 404.
   */
  @GetMapping("/{id}/targets")
  public ApiResponse<List<NotificationTargetStateResponse>> targets(
      @PathVariable long id, Authentication authentication) {
    return ApiResponse.ok(queries.targets(Recipients.of(authentication), id));
  }

  @PostMapping("/{id}/read")
  public ApiResponse<NotificationResponse> markRead(
      @PathVariable long id, Authentication authentication) {
    return ApiResponse.ok(reads.markRead(Recipients.of(authentication), id));
  }

  @PostMapping("/read-all")
  public ApiResponse<NotificationSummaryResponse> markAllRead(
      @Valid @RequestBody NotificationReadAllRequest request, Authentication authentication) {
    return ApiResponse.ok(reads.markAllRead(Recipients.of(authentication), request.upToId()));
  }
}
