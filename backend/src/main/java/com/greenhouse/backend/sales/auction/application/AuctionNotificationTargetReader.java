package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.notification.api.NotificationTargetReader;
import com.greenhouse.backend.notification.api.NotificationTargetState;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewStatus;
import com.greenhouse.backend.sales.auction.repository.AuctionLotReviewItemRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionResultLineRepository;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * States of the targets auction notifications point at: a review item is open until resolved or
 * dismissed, an inferred failure until confirmed or cancelled (or replaced by real results).
 */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuctionNotificationTargetReader implements NotificationTargetReader {

  private final AuctionLotReviewItemRepository reviewItems;
  private final AuctionResultLineRepository resultLines;

  @Override
  public Set<String> kinds() {
    return Set.of(
        AuctionNotificationTypes.RESULT_DAY,
        AuctionNotificationTypes.REVIEW_ITEM,
        AuctionNotificationTypes.INFERRED_FAILURE);
  }

  @Override
  public Map<String, NotificationTargetState> read(String kind, Collection<String> refs) {
    return switch (kind) {
      case AuctionNotificationTypes.RESULT_DAY -> {
        var states = new HashMap<String, NotificationTargetState>();
        refs.forEach(ref -> states.put(ref, NotificationTargetState.NONE));
        yield states;
      }
      case AuctionNotificationTypes.REVIEW_ITEM ->
          judge(
              refs,
              ids -> reviewItems.findExistingIdsIn(ids),
              ids -> reviewItems.findOpenIdsIn(ids, AuctionLotReviewStatus.OPEN));
      case AuctionNotificationTypes.INFERRED_FAILURE ->
          judge(
              refs,
              ids -> resultLines.findExistingIdsIn(ids),
              ids -> resultLines.findUndecidedInferredFailureIdsIn(ids));
      default -> Map.of();
    };
  }

  /** Refs are {@code <lotId>:<id>}; the state depends on the id only. */
  private static Map<String, NotificationTargetState> judge(
      Collection<String> refs,
      Function<Collection<Long>, List<Long>> existing,
      Function<Collection<Long>, List<Long>> open) {
    var idsByRef = new LinkedHashMap<String, Long>();
    for (String ref : refs) {
      Long id = idOf(ref);
      if (id != null) idsByRef.put(ref, id);
    }
    if (idsByRef.isEmpty()) return Map.of();
    var ids = Set.copyOf(idsByRef.values());
    var found = new HashSet<>(existing.apply(ids));
    var stillOpen = new HashSet<>(open.apply(ids));
    var states = new HashMap<String, NotificationTargetState>();
    idsByRef.forEach(
        (ref, id) -> {
          if (found.contains(id))
            states.put(
                ref,
                stillOpen.contains(id)
                    ? NotificationTargetState.OPEN
                    : NotificationTargetState.CLOSED);
        });
    return states;
  }

  private static Long idOf(String ref) {
    int colon = ref.indexOf(':');
    try {
      return Long.parseLong(ref.substring(colon + 1));
    } catch (NumberFormatException exception) {
      return null;
    }
  }
}
