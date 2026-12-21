package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.api.PageRequests;
import com.greenhouse.backend.common.api.PageResponse;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.notification.api.NotificationTargetState;
import com.greenhouse.backend.notification.dto.NotificationResponse;
import com.greenhouse.backend.notification.dto.NotificationSummaryResponse;
import com.greenhouse.backend.notification.dto.NotificationTargetStateResponse;
import com.greenhouse.backend.notification.repository.NotificationEventRepository;
import com.greenhouse.backend.notification.repository.NotificationRow;
import com.greenhouse.backend.notification.repository.NotificationTargetRepository;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;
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
  private final NotificationTargets targets;
  private final NotificationTargetRepository storedTargets;
  private final NotificationTypeRegistry types;

  /** Newest activity first: a merged notification moves back to the top. */
  public PageResponse<NotificationResponse> list(
      NotificationRecipient recipient, int page, int size, boolean unreadOnly) {
    PageRequests.validate(page, size);
    var pageable = PageRequest.of(page, size);
    if (recipient.anonymous()) return PageResponse.from(Page.empty(pageable));
    var rows = events.findVisible(recipient.username(), recipient.roles(), unreadOnly, pageable);
    var single = targets.single(rows.map(NotificationRow::event).getContent());
    return PageResponse.from(
        rows.map(
            row ->
                NotificationResponses.of(
                    row.event(), row.read(), single.get(row.event().getId()))));
  }

  /**
   * Targets of one notification with their state now, judged by the modules that own them in one
   * batch per kind. Targets of a kind no reader judges any more show as gone.
   */
  public PageResponse<NotificationTargetStateResponse> targets(
      NotificationRecipient recipient, long id, int page, int size) {
    PageRequests.validate(page, size);
    var event =
        recipient.anonymous()
            ? null
            : events.findForRecipient(id, recipient.username(), recipient.roles()).orElse(null);
    if (event == null) throw new NotFoundException("알림을 찾을 수 없습니다.");
    var stored = storedTargets.findPage(id, PageRequest.of(page, size));
    var refsByKind =
        stored.getContent().stream()
            .collect(
                Collectors.groupingBy(
                    target -> target.getId().kind(),
                    Collectors.mapping(target -> target.getId().ref(), Collectors.toList())));
    var states = new HashMap<String, Map<String, NotificationTargetState>>();
    refsByKind.forEach(
        (kind, refs) ->
            states.put(
                kind,
                types.reader(kind).map(reader -> reader.read(kind, refs)).orElse(Map.of())));
    return PageResponse.from(
        stored.map(
            target -> {
              var key = target.getId();
              return new NotificationTargetStateResponse(
                  key.kind(),
                  key.ref(),
                  states
                      .getOrDefault(key.kind(), Map.of())
                      .getOrDefault(key.ref(), NotificationTargetState.GONE));
            }));
  }

  public NotificationSummaryResponse summary(NotificationRecipient recipient) {
    if (recipient.anonymous()) return new NotificationSummaryResponse(0, null);
    return new NotificationSummaryResponse(
        events.countUnread(recipient.username(), recipient.roles()),
        events.findLatestId(recipient.username(), recipient.roles()).orElse(null));
  }
}
