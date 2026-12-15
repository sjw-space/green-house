package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.auction.application.AuctionRoundFailureInferenceService.Round;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;

@Slf4j
class AuctionRoundFailureInferenceJob {

  static final String METRIC_TASK = "auction-round-failure-inference";
  private final AuctionRoundFailureInferenceService inference;
  private final AuctionWindowExpiryService expiry;
  private final AuctionMatchingRulesService rules;
  private final ScheduledTaskMetrics metrics;

  AuctionRoundFailureInferenceJob(
      AuctionRoundFailureInferenceService inference,
      AuctionWindowExpiryService expiry,
      AuctionMatchingRulesService rules,
      ScheduledTaskMetrics metrics) {
    this.inference = inference;
    this.expiry = expiry;
    this.rules = rules;
    this.metrics = metrics;
    metrics.register(METRIC_TASK);
  }

  @Scheduled(
      cron = "${sales.auction.round-failure.cron:0 0 7 * * *}",
      zone = "Asia/Seoul",
      scheduler = "auctionRoundFailureScheduler")
  public void infer() {
    int inferred = 0;
    int attempted = 0;
    int failed = 0;
    List<Round> rounds;
    AuctionMatchingRules current;
    try {
      // Matching, inference and expiry share the round limit, so a lot leaves all three at the
      // same round.
      current = rules.current();
      rounds = inference.pendingRounds(current.maxRounds());
    } catch (RuntimeException exception) {
      metrics.recordFailure(METRIC_TASK);
      throw exception;
    }
    for (var round : rounds) {
      if (Thread.currentThread().isInterrupted()) return;
      attempted++;
      try {
        inferred += inference.infer(round);
      } catch (RuntimeException exception) {
        failed++;
        // Each round commits separately; the next run retries the failed round.
        log.warn(
            "유찰 추정 실패 partnerId={} date={}: {}",
            round.partnerId(),
            round.auctionDate(),
            exception.getMessage());
      }
    }
    int expired = 0;
    if (Thread.currentThread().isInterrupted()) return;
    attempted++;
    try {
      expired = expiry.expire(current.maxRounds(), current.version());
    } catch (RuntimeException exception) {
      failed++;
      log.warn("경매 기간 만료 판정 실패: {}", exception.getMessage());
    }
    metrics.record(METRIC_TASK, attempted, failed);
    if (inferred > 0) log.info("유찰 추정 등록 lots={}", inferred);
    if (expired > 0) log.info("경매 기간 만료 반환 추정 lots={}", expired);
  }
}
