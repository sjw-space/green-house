package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewItem;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository.WindowExpiryCandidate;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Opens a return-inference review for lots whose auction window ended with a remainder still at the
 * auction house (ADR-005 3.6). Quantities and statuses stay unchanged.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuctionWindowExpiryService {

  static final int LOT_LIMIT = 2_000;
  private final AuctionShipmentLotRepository lots;
  private final AuctionRoundWindowReader windows;
  private final AuctionNotifications notifications;
  private final Clock clock;

  /**
   * Judges every candidate in one transaction and returns how many lots received an item. A failed
   * run changes nothing; the next daily run judges the same lots again.
   */
  @Transactional
  public int expire(int maxRounds, long ruleVersion) {
    var today = TimeConfig.farmToday(clock);
    // A window ends at the earliest the day after shipment; it has ended once that day is past.
    var candidates =
        lots.findWindowExpiryCandidates(today.minusDays(2), PageRequest.ofSize(LOT_LIMIT + 1));
    if (candidates.isEmpty()) return 0;
    if (candidates.size() > LOT_LIMIT) {
      log.warn("경매 기간 만료 판정 대상이 상한을 넘어 앞의 {}건만 판정합니다", LOT_LIMIT);
      candidates = candidates.subList(0, LOT_LIMIT);
    }
    var from =
        candidates.stream()
            .map(WindowExpiryCandidate::getShipmentDate)
            .min(Comparator.naturalOrder())
            .orElseThrow();
    var byPartner =
        windows.read(
            candidates.stream().map(WindowExpiryCandidate::getPartnerId).distinct().toList(),
            from,
            today);
    var ends = new HashMap<Long, LocalDate>();
    for (var candidate : candidates) {
      var window = byPartner.get(candidate.getPartnerId());
      if (window != null)
        ends.put(candidate.getLotId(), window.windowEnd(candidate.getShipmentDate(), maxRounds));
    }
    var ids = ends.keySet().stream().sorted().toList();
    if (ids.isEmpty()) return 0;
    // Lock in id order before loading so result and decision writers have committed.
    lots.lockRoundLots(ids);
    var now = TimeConfig.utcNow(clock);
    var opened = new ArrayList<AuctionLotReviewItem>();
    for (var lot : lots.findWithReviewItemsByIdIn(ids)) {
      lot.expireAuctionWindow(ends.get(lot.getId()), ruleVersion, today, now)
          .ifPresent(opened::add);
    }
    // The notification points at the new items, so they need their ids first.
    lots.flush();
    notifications.auctionWindowsExpired(opened);
    return opened.size();
  }
}
