package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationTarget;
import com.greenhouse.backend.notification.domain.NotificationEventEntity;
import com.greenhouse.backend.notification.domain.NotificationTargetEntity;
import com.greenhouse.backend.notification.dto.NotificationResponse.NotificationTargetResponse;
import com.greenhouse.backend.notification.repository.NotificationTargetRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Stores the targets of notifications and reads the one target of single-target ones. */
@Component
@RequiredArgsConstructor
class NotificationTargets {

  private final NotificationTargetRepository targets;

  /**
   * Adds the draft's targets the notification does not hold yet, up to the maximum. Runs under the
   * notification's row lock, so concurrent producers never store a target twice.
   */
  void add(NotificationEventEntity event, List<NotificationTarget> drafted) {
    if (drafted.isEmpty()) return;
    var byKind =
        drafted.stream()
            .collect(
                Collectors.groupingBy(
                    NotificationTarget::kind,
                    LinkedHashMap::new,
                    Collectors.mapping(NotificationTarget::ref, Collectors.toList())));
    var fresh = new ArrayList<NotificationTarget>();
    byKind.forEach(
        (kind, refs) -> {
          var stored = new HashSet<>(targets.findStoredRefs(event.getId(), kind, refs));
          for (String ref : refs)
            if (!stored.contains(ref)) fresh.add(new NotificationTarget(kind, ref));
        });
    int room = NotificationDraft.MAX_STORED_TARGETS - event.getTargetCount();
    var kept = fresh.subList(0, Math.max(0, Math.min(room, fresh.size())));
    targets.saveAll(
        kept.stream()
            .map(
                target ->
                    new NotificationTargetEntity(
                        event.getId(), target.kind(), target.ref(), event.getOccurrenceCount()))
            .toList());
    event.addTargets(kept.size(), kept.size() < fresh.size());
  }

  /** The target of each notification that has exactly one. */
  Map<Long, NotificationTargetResponse> single(Collection<NotificationEventEntity> events) {
    var ids =
        events.stream().filter(e -> e.getTargetCount() == 1).map(e -> e.getId()).toList();
    if (ids.isEmpty()) return Map.of();
    return targets.findByNotificationIds(ids).stream()
        .collect(
            Collectors.toMap(
                t -> t.getId().notificationId(),
                t -> new NotificationTargetResponse(t.getId().kind(), t.getId().ref()),
                (first, second) -> first));
  }
}
