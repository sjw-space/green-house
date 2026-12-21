package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.notification.api.NotificationTargetReader;
import com.greenhouse.backend.notification.api.NotificationTargetState;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewItem;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLine;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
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
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * States of the targets auction notifications point at: a review item is open until resolved or
 * dismissed, an inferred failure until confirmed or cancelled (or replaced by real results). Also
 * the names, dates and quantities the notification detail shows each target by.
 */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuctionNotificationTargetReader implements NotificationTargetReader {

  private final AuctionLotReviewItemRepository reviewItems;
  private final AuctionResultLineRepository resultLines;
  private final BusinessPartnerQueryApi partners;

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

  /**
   * Facts by kind, with the keys {@link AuctionNotificationTypes} lists for each. Every kind takes
   * one query and one batch of auction house names.
   */
  @Override
  public Map<String, Map<String, String>> describe(String kind, Collection<String> refs) {
    return switch (kind) {
      case AuctionNotificationTypes.RESULT_DAY -> describeResultDays(refs);
      case AuctionNotificationTypes.REVIEW_ITEM -> {
        var ids = idsByRef(refs);
        var items = new HashMap<Long, AuctionLotReviewItem>();
        if (!ids.isEmpty())
          reviewItems
              .findAllWithLotByIdIn(Set.copyOf(ids.values()))
              .forEach(item -> items.put(item.getId(), item));
        var names = houseNames(items.values().stream().map(item -> item.getLot()).toList());
        yield facts(
            ids,
            items,
            item -> {
              var facts = lotFacts(item.getLot(), names);
              put(facts, "windowEndDate", item.getWindowEndDate());
              return facts;
            });
      }
      case AuctionNotificationTypes.INFERRED_FAILURE -> {
        var ids = idsByRef(refs);
        var lines = new HashMap<Long, AuctionResultLine>();
        if (!ids.isEmpty())
          resultLines
              .findAllWithLotByIdIn(Set.copyOf(ids.values()))
              .forEach(line -> lines.put(line.getId(), line));
        var names =
            houseNames(
                lines.values().stream()
                    .map(line -> line.getAuctionAttempt().getShipmentLot())
                    .toList());
        yield facts(
            ids,
            lines,
            line -> {
              var facts = lotFacts(line.getAuctionAttempt().getShipmentLot(), names);
              put(facts, "auctionDate", line.getAuctionDate());
              put(facts, "failedQuantity", line.getInferredFailureInitialQuantity());
              return facts;
            });
      }
      default -> Map.of();
    };
  }

  private Map<String, Map<String, String>> describeResultDays(Collection<String> refs) {
    var houses = new LinkedHashMap<String, Long>();
    for (String ref : refs) {
      int colon = ref.indexOf(':');
      try {
        houses.put(ref, Long.parseLong(ref.substring(0, Math.max(colon, 0))));
      } catch (NumberFormatException exception) {
        // Not a result day ref: shows by its ref.
      }
    }
    var names =
        houses.isEmpty()
            ? Map.<Long, BusinessPartnerQueryApi.Identity>of()
            : partners.getIdentities(Set.copyOf(houses.values()));
    var result = new HashMap<String, Map<String, String>>();
    houses.forEach(
        (ref, houseId) -> {
          var facts = new HashMap<String, String>();
          String date = ref.substring(ref.indexOf(':') + 1);
          if (!date.equals("none")) facts.put("auctionDate", date);
          var house = names.get(houseId);
          if (house != null) facts.put("auctionHouseName", house.name());
          result.put(ref, facts);
        });
    return result;
  }

  private Map<Long, BusinessPartnerQueryApi.Identity> houseNames(
      Collection<AuctionShipmentLot> lots) {
    var ids =
        lots.stream()
            .map(lot -> lot.getShipment().getAuctionHouseId())
            .filter(id -> id != null)
            .collect(Collectors.toSet());
    return ids.isEmpty() ? Map.of() : partners.getIdentities(ids);
  }

  private static Map<String, String> lotFacts(
      AuctionShipmentLot lot, Map<Long, BusinessPartnerQueryApi.Identity> houses) {
    var facts = new HashMap<String, String>();
    var house = houses.get(lot.getShipment().getAuctionHouseId());
    put(facts, "auctionHouseName", house == null ? null : house.name());
    put(facts, "shipmentDate", lot.getShipment().getShipmentDate());
    put(facts, "itemName", lot.getItemName());
    put(facts, "varietyName", lot.getVarietyName());
    put(facts, "grade", lot.getShipmentGrade());
    put(facts, "quantity", lot.getShippedQuantity());
    return facts;
  }

  private static <T> Map<String, Map<String, String>> facts(
      Map<String, Long> idsByRef, Map<Long, T> found, Function<T, Map<String, String>> describe) {
    var result = new HashMap<String, Map<String, String>>();
    idsByRef.forEach(
        (ref, id) -> {
          var entity = found.get(id);
          if (entity != null) result.put(ref, describe.apply(entity));
        });
    return result;
  }

  private static void put(Map<String, String> facts, String key, Object value) {
    if (value != null && !value.toString().isBlank()) facts.put(key, value.toString());
  }

  /** Refs are {@code <lotId>:<id>}; the state depends on the id only. */
  private static Map<String, NotificationTargetState> judge(
      Collection<String> refs,
      Function<Collection<Long>, List<Long>> existing,
      Function<Collection<Long>, List<Long>> open) {
    var idsByRef = idsByRef(refs);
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

  private static Map<String, Long> idsByRef(Collection<String> refs) {
    var idsByRef = new LinkedHashMap<String, Long>();
    for (String ref : refs) {
      Long id = idOf(ref);
      if (id != null) idsByRef.put(ref, id);
    }
    return idsByRef;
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
