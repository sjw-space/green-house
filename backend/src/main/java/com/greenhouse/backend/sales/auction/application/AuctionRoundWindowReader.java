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
    // A day from either source counts once; the window dedupes by date.
    var days = new HashMap<Long, List<LocalDate>>();
    markets.values().forEach(id -> days.put(id, new ArrayList<>()));
    for (var day : collected.resultDays(markets.keySet(), from, through))
      days.get(markets.get(day.market())).add(day.auctionDate());
    for (AuctionDay day : auctionDays.confirmedDays(from, through)) {
      var houseDays = days.get(day.partnerId());
      if (houseDays != null) houseDays.add(day.auctionDate());
    }
    var windows = new HashMap<Long, AuctionRoundWindow>();
    days.forEach((id, houseDays) -> windows.put(id, AuctionRoundWindow.of(houseDays)));
    return windows;
  }
}
