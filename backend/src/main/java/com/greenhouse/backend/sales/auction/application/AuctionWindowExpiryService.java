package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository.WindowExpiryCandidate;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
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
  private final Clock clock;

  /** A lot whose window ended on {@code windowEnd}, before the farm's business day. */
  public record Expiry(long lotId, LocalDate windowEnd) {}

  @Transactional(readOnly = true)
  public List<Expiry> expiredWindows(int maxRounds) {
    var today = TimeConfig.farmToday(clock);
    // A window ends at the earliest the day after shipment; it has ended once that day is past.
    List<WindowExpiryCandidate> candidates =
        lots.findWindowExpiryCandidates(today.minusDays(2), PageRequest.ofSize(LOT_LIMIT + 1));
    if (candidates.isEmpty()) return List.of();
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
    return candidates.stream()
        .filter(candidate -> byPartner.containsKey(candidate.getPartnerId()))
        .map(
            candidate ->
                new Expiry(
                    candidate.getLotId(),
                    byPartner
                        .get(candidate.getPartnerId())
                        .windowEnd(candidate.getShipmentDate(), maxRounds)))
        .filter(expiry -> expiry.windowEnd().isBefore(today))
        .toList();
  }

  /** Records expiry items for one batch and returns how many lots received one. */
  @Transactional
  public int expire(List<Expiry> expiries, long ruleVersion) {
    if (expiries.isEmpty()) return 0;
    var ends = expiries.stream().collect(Collectors.toMap(Expiry::lotId, Expiry::windowEnd));
    var ids = ends.keySet().stream().sorted().toList();
    // Lock in id order before loading so result and decision writers have committed.
    lots.lockRoundLots(ids);
    Map<Long, AuctionShipmentLot> loaded =
        lots.findWithReviewItemsByIdIn(ids).stream()
            .collect(Collectors.toMap(AuctionShipmentLot::getId, Function.identity()));
    var today = TimeConfig.farmToday(clock);
    var now = TimeConfig.utcNow(clock);
    int expired = 0;
    for (var id : ids) {
      var lot = loaded.get(id);
      if (lot != null && lot.expireAuctionWindow(ends.get(id), ruleVersion, today, now)) expired++;
    }
    return expired;
  }
}
