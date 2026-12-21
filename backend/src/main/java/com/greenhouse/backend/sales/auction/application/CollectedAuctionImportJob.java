package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource;
import java.util.HashSet;
import java.util.Set;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Stores new fax result rows, then, when enabled, auto-matches them the way the results screen's
 * button does, so connected and review-needing rows show in the arrival notification.
 */
@Component
@Slf4j
public class CollectedAuctionImportJob {

  static final String METRIC_TASK = "fax-result-import";
  static final String AUTO_MATCH_METRIC_TASK = "fax-result-auto-match";
  private static final int BATCH = 100;
  private final FaxAuctionResultSource source;
  private final CollectedAuctionImportService importer;
  private final CollectedAuctionAutoMatchService autoMatch;
  private final boolean autoMatchEnabled;
  private final ScheduledTaskMetrics metrics;
  private String cursor = "";
  // Documents waiting for their sender fax number; logged once until they are stored.
  private final Set<String> held = new HashSet<>();

  CollectedAuctionImportJob(
      FaxAuctionResultSource source,
      CollectedAuctionImportService importer,
      CollectedAuctionAutoMatchService autoMatch,
      @Value("${sales.auction.auto-match.enabled:false}") boolean autoMatchEnabled,
      @Value("${app.demo.enabled:false}") boolean demo,
      ScheduledTaskMetrics metrics) {
    this.source = source;
    this.importer = importer;
    this.autoMatch = autoMatch;
    this.autoMatchEnabled = autoMatchEnabled && !demo;
    this.metrics = metrics;
    if (source.configured()) metrics.register(METRIC_TASK);
    if (source.configured() && this.autoMatchEnabled) metrics.register(AUTO_MATCH_METRIC_TASK);
  }

  @Scheduled(fixedDelayString = "${sales.auction.fax.import-delay-ms:30000}")
  public synchronized void collect() {
    if (!source.configured()) return;
    int created = 0;
    try {
      var documents = source.documentsAfter(cursor, BATCH);
      for (var document : documents) {
        var stored = importer.store(document);
        if (stored.isPresent()) {
          held.remove(document.id());
          created += stored.getAsInt();
        } else if (held.add(document.id())) {
          log.warn(
              "발신 번호로 경매장을 정할 수 없는 팩스 결과를 보류합니다. 설정에서 경매장 발신 번호를 확인하세요. document={}",
              document.id());
        }
        cursor = document.id();
      }
      if (documents.size() < BATCH) cursor = "";
      metrics.record(METRIC_TASK, 1, 0);
    } catch (FaxAuctionResultSource.Unavailable e) {
      log.warn("팩스 OCR 조회에 실패했습니다. 다음 주기에 다시 시도합니다.");
      metrics.record(METRIC_TASK, 1, 1);
    } catch (RuntimeException e) {
      metrics.recordFailure(METRIC_TASK);
      throw e;
    }
    if (created > 0 && autoMatchEnabled) matchArrivals();
  }

  /** Rows that fail stay for the next arrival or the button; the import itself has succeeded. */
  private void matchArrivals() {
    try {
      var result = autoMatch.autoMatchArrivals();
      metrics.record(AUTO_MATCH_METRIC_TASK, 1, 0);
      log.info(
          "팩스 결과 자동 매칭 confirmed={} review={} remaining={}",
          result.confirmedCount(),
          result.reviewCount(),
          result.remainingCount());
    } catch (RuntimeException e) {
      metrics.record(AUTO_MATCH_METRIC_TASK, 1, 1);
      log.warn("팩스 결과 자동 매칭 실패: {}", e.getMessage(), e);
    }
  }
}
