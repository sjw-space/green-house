package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionRoundWindow;
import com.greenhouse.backend.sales.auction.repository.AtAuctionObservationRepository;
import com.greenhouse.backend.sales.auction.repository.AtAuctionObservationRepository.AuctionDay;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Reads each auction house's auction days: result-sheet days and confirmed aT days, merged by date.
 * Result sheets name the market as the auction house's partner name, as result matching does.
 */
@Component
@RequiredArgsConstructor
class AuctionRoundWindowReader {

  private final BusinessPartnerQueryApi partners;
  private final AtAuctionObservationRepository auctionDays;
  private final CollectedAuctionResultRepository collected;

  /** Windows of the given auction houses; partners of another type are left out. */
  Map<Long, AuctionRoundWindow> read(
      Collection<Long> partnerIds, LocalDate from, LocalDate through) {
    if (partnerIds.isEmpty()) return Map.of();
    var markets = new HashMap<String, Long>();
    partners
        .getIdentities(partnerIds)
        .values()
        .forEach(
            identity -> {
              if (identity.partnerType() == PartnerType.AUCTION_HOUSE)
                markets.put(identity.name(), identity.id());
            });
    var resultDays = new HashMap<Long, List<LocalDate>>();
    for (var day : collected.resultDays(markets.keySet(), from, through)) {
      resultDays
          .computeIfAbsent(markets.get(day.market()), unused -> new ArrayList<>())
          .add(day.auctionDate());
    }
    var houses = new HashSet<>(markets.values());
    var confirmedDays = new HashMap<Long, List<LocalDate>>();
    for (AuctionDay day : auctionDays.confirmedDays(from, through)) {
      if (houses.contains(day.partnerId()))
        confirmedDays
            .computeIfAbsent(day.partnerId(), unused -> new ArrayList<>())
            .add(day.auctionDate());
    }
    var windows = new HashMap<Long, AuctionRoundWindow>();
    for (Long id : houses) {
      windows.put(
          id,
          AuctionRoundWindow.merged(
              resultDays.getOrDefault(id, List.of()), confirmedDays.getOrDefault(id, List.of())));
    }
    return windows;
  }
}
