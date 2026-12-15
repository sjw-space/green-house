package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.auction.application.AuctionRoundFailureInferenceService.Round;
import com.greenhouse.backend.sales.auction.application.AuctionWindowExpiryService.Expiry;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;

@Slf4j
class AuctionRoundFailureInferenceJob {

  static final String METRIC_TASK = "auction-round-failure-inference";
  static final int EXPIRY_BATCH = 100;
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
    List<Expiry> expiries;
    long ruleVersion;
    try {
      // Matching, inference and expiry share the round limit, so a lot leaves all three at the
      // same round.
      var current = rules.current();
      ruleVersion = current.version();
      rounds = inference.pendingRounds(current.maxRounds());
      expiries = expiry.expiredWindows(current.maxRounds());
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
    for (int index = 0; index < expiries.size(); index += EXPIRY_BATCH) {
      if (Thread.currentThread().isInterrupted()) return;
      attempted++;
      var batch = expiries.subList(index, Math.min(index + EXPIRY_BATCH, expiries.size()));
      try {
        expired += expiry.expire(batch, ruleVersion);
      } catch (RuntimeException exception) {
        failed++;
        // Each batch commits separately; the next run judges the remaining lots again.
        log.warn("경매 기간 만료 판정 실패 lots={}: {}", batch.size(), exception.getMessage());
      }
    }
    metrics.record(METRIC_TASK, attempted, failed);
    if (inferred > 0) log.info("유찰 추정 등록 lots={}", inferred);
    if (expired > 0) log.info("경매 기간 만료 반환 추정 lots={}", expired);
  }
}
