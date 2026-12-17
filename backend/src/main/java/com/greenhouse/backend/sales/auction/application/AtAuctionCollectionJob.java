package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.port.out.AtOrchidAuctionSource;
import com.greenhouse.backend.sales.auction.application.port.out.AtOrchidAuctionSource.Market;
import com.greenhouse.backend.sales.auction.application.port.out.AtOrchidAuctionSource.Unavailable;
import com.greenhouse.backend.sales.auction.domain.AtAuctionObservation;
import com.greenhouse.backend.sales.auction.domain.AtAuctionObservation.Source;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;

@Slf4j
class AtAuctionCollectionJob {

  static final String METRIC_TASK = "at-auction-collection";
  private static final int LOOKBACK_DAYS = 7;
  private final AtOrchidAuctionSource source;
  private final BusinessPartnerQueryApi partners;
  private final AtAuctionObservationService observations;
  private final Clock clock;
  // Read on every run: the market of each house is edited in settings.
  private final Supplier<Map<Market, Long>> partnerIds;
  private final ScheduledTaskMetrics metrics;

  AtAuctionCollectionJob(
      AtOrchidAuctionSource source,
      BusinessPartnerQueryApi partners,
      AtAuctionObservationService observations,
      Clock clock,
      Supplier<Map<Market, Long>> partnerIds,
      ScheduledTaskMetrics metrics) {
    this.source = source;
    this.partners = partners;
    this.observations = observations;
    this.clock = clock;
    this.partnerIds = partnerIds;
    this.metrics = metrics;
    metrics.register(METRIC_TASK);
  }

  @Scheduled(
      cron = "${sales.auction.at.cron:0 30 6,14 * * *}",
      zone = "Asia/Seoul",
      scheduler = "atAuctionScheduler")
  public void collect() {
    try {
      collectAll();
    } catch (RuntimeException exception) {
      metrics.recordFailure(METRIC_TASK);
      throw exception;
    }
  }

  private void collectAll() {
    var today = TimeConfig.farmToday(clock);
    var from = today.minusDays(LOOKBACK_DAYS - 1);
    var tally = new Tally();
    var houses = partnerIds.get();
    for (var market : Market.values()) {
      if (Thread.currentThread().isInterrupted()) return;
      Long partnerId = houses.get(market);
      if (partnerId == null) continue;
      if (!isActiveAuctionHouse(partnerId)) {
        tally.failed();
        continue;
      }
      boolean confirmedToday = collectStatistics(market, partnerId, from, today, tally);
      if (!confirmedToday && market != Market.GOYANG && !Thread.currentThread().isInterrupted()) {
        collectRealtime(market, partnerId, today, tally);
      }
    }
    metrics.record(METRIC_TASK, tally.attempted, tally.failed);
  }

  private boolean collectStatistics(
      Market market, long partnerId, LocalDate from, LocalDate today, Tally tally) {
    var checkedAt = clock.instant();
    try {
      var quantities = source.dailyQuantities(market, from, today);
      var days =
          from.datesUntil(today.plusDays(1))
              .map(
                  date ->
                      new AtAuctionObservation(
                          date, quantities.containsKey(date), quantities.get(date)))
              .toList();
      observations.store(partnerId, Source.STATISTICS, checkedAt, days);
      tally.succeeded();
      return quantities.containsKey(today);
    } catch (Unavailable exception) {
      log.warn(
          "aT 경매통계 조회 실패 market={} dates={}..{}: {}", market, from, today, exception.getMessage());
      tally.failed();
      return false;
    }
  }

  private void collectRealtime(Market market, long partnerId, LocalDate today, Tally tally) {
    var checkedAt = clock.instant();
    try {
      boolean confirmed = source.hasRealtimeSale(market, today);
      observations.store(
          partnerId,
          Source.REALTIME,
          checkedAt,
          List.of(new AtAuctionObservation(today, confirmed, null)));
      tally.succeeded();
    } catch (Unavailable exception) {
      log.warn("aT 실시간 경매 조회 실패 market={} date={}: {}", market, today, exception.getMessage());
      tally.failed();
    }
  }

  private boolean isActiveAuctionHouse(long partnerId) {
    try {
      var partner = partners.getInfo(partnerId);
      if (partner.active() && partner.partnerType() == PartnerType.AUCTION_HOUSE) return true;
    } catch (NotFoundException ignored) {
      // A missing, inactive, or wrongly typed partner is a configuration error.
    }
    log.warn("aT 경매 수집 대상에 활성 경매장 거래처가 필요합니다 partnerId={}", partnerId);
    return false;
  }

  /** Source calls and partner checks of one run; a misconfigured partner counts as a failure. */
  private static final class Tally {
    private int attempted;
    private int failed;

    void succeeded() {
      attempted++;
    }

    void failed() {
      attempted++;
      failed++;
    }
  }
}
