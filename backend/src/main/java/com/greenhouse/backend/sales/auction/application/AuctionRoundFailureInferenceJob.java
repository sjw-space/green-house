package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.auction.application.AuctionRoundFailureInferenceService.Round;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;

@Slf4j
class AuctionRoundFailureInferenceJob {

  static final String METRIC_TASK = "auction-round-failure-inference";
  private final AuctionRoundFailureInferenceService inference;
  private final AuctionMatchingRulesService rules;
  private final ScheduledTaskMetrics metrics;

  AuctionRoundFailureInferenceJob(
      AuctionRoundFailureInferenceService inference,
      AuctionMatchingRulesService rules,
      ScheduledTaskMetrics metrics) {
    this.inference = inference;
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
    try {
      // Matching and inference share the round limit, so a lot leaves both at the same round.
      rounds = inference.pendingRounds(rules.current().maxRounds());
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
    metrics.record(METRIC_TASK, attempted, failed);
    if (inferred > 0) log.info("유찰 추정 등록 lots={}", inferred);
  }
}
