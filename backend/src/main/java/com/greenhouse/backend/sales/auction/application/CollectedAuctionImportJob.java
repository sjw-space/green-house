package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource;
import java.util.HashSet;
import java.util.Set;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@Slf4j
public class CollectedAuctionImportJob {

  static final String METRIC_TASK = "fax-result-import";
  private static final int BATCH = 100;
  private final FaxAuctionResultSource source;
  private final CollectedAuctionImportService importer;
  private final ScheduledTaskMetrics metrics;
  private String cursor = "";
  // Documents waiting for their sender fax number; logged once until they are stored.
  private final Set<String> held = new HashSet<>();

  CollectedAuctionImportJob(
      FaxAuctionResultSource source,
      CollectedAuctionImportService importer,
      ScheduledTaskMetrics metrics) {
    this.source = source;
    this.importer = importer;
    this.metrics = metrics;
    if (source.configured()) metrics.register(METRIC_TASK);
  }

  private void notifyHeld(FaxAuctionResultSource.Document document) {
    try {
      importer.notifyHeld(document);
    } catch (RuntimeException exception) {
      // The document keeps being retried; only the notification is lost.
      log.warn("팩스 보류 알림 기록 실패 document={}: {}", document.id(), exception.getMessage());
    }
  }

  @Scheduled(fixedDelayString = "${sales.auction.fax.import-delay-ms:30000}")
  public synchronized void collect() {
    if (!source.configured()) return;
    try {
      var documents = source.documentsAfter(cursor, BATCH);
      for (var document : documents) {
        if (importer.store(document)) {
          held.remove(document.id());
        } else if (held.add(document.id())) {
          log.warn(
              "발신 번호로 경매장을 정할 수 없는 팩스 결과를 보류합니다. 설정에서 경매장 발신 번호를 확인하세요. document={}",
              document.id());
          notifyHeld(document);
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
  }
}
