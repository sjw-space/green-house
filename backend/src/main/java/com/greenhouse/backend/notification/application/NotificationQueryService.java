package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.api.PageRequests;
import com.greenhouse.backend.common.api.PageResponse;
import com.greenhouse.backend.notification.dto.NotificationResponse;
import com.greenhouse.backend.notification.dto.NotificationSummaryResponse;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationQueryService {

  private final NotificationEventRepository events;

  /** Newest activity first: a merged notification moves back to the top. */
  public PageResponse<NotificationResponse> list(
      NotificationRecipient recipient, int page, int size, boolean unreadOnly) {
    PageRequests.validate(page, size);
    var pageable = PageRequest.of(page, size);
    if (recipient.anonymous()) return PageResponse.from(Page.empty(pageable));
    return PageResponse.from(
        events
            .findVisible(recipient.username(), recipient.roles(), unreadOnly, pageable)
            .map(NotificationResponses::of));
  }

  public NotificationSummaryResponse summary(NotificationRecipient recipient) {
    if (recipient.anonymous()) return new NotificationSummaryResponse(0, null);
    return new NotificationSummaryResponse(
        events.countUnread(recipient.username(), recipient.roles()),
        events.findLatestId(recipient.username(), recipient.roles()).orElse(null));
  }
}
