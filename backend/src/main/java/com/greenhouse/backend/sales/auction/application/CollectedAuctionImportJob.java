package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource;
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

  CollectedAuctionImportJob(
      FaxAuctionResultSource source,
      CollectedAuctionImportService importer,
      ScheduledTaskMetrics metrics) {
    this.source = source;
    this.importer = importer;
    this.metrics = metrics;
    if (source.configured()) metrics.register(METRIC_TASK);
  }

  @Scheduled(fixedDelayString = "${sales.auction.fax.import-delay-ms:30000}")
  public synchronized void collect() {
    if (!source.configured()) return;
    try {
      var documents = source.documentsAfter(cursor, BATCH);
      for (var document : documents) {
        importer.store(document);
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
