package com.greenhouse.backend.sales.auction.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

class CollectedAuctionImportJobTest {

  private final SimpleMeterRegistry registry = new SimpleMeterRegistry();
  private final ScheduledTaskMetrics metrics =
      new ScheduledTaskMetrics(
          registry, Clock.fixed(Instant.parse("2026-12-14T00:00:00Z"), ZoneOffset.UTC));
  private final FaxAuctionResultSource source = mock(FaxAuctionResultSource.class);
  private final CollectedAuctionImportService importer = mock(CollectedAuctionImportService.class);

  @Test
  void countsUnavailableSourceAsFailedRun() {
    when(source.configured()).thenReturn(true);
    when(source.documentsAfter("", 100))
        .thenReturn(List.of())
        .thenThrow(new FaxAuctionResultSource.Unavailable(new RuntimeException("down")));
    var job = new CollectedAuctionImportJob(source, importer, metrics);

    job.collect();
    job.collect();

    assertThat(runs("success")).isEqualTo(1);
    assertThat(runs("failure")).isEqualTo(1);
  }

  @Test
  void retriesHeldDocumentsOnTheNextPass() {
    var document =
        new FaxAuctionResultSource.Document(
            "held", "held/fax.tif", 1, Instant.EPOCH, JsonNodeFactory.instance.objectNode());
    when(source.configured()).thenReturn(true);
    when(source.documentsAfter("", 100)).thenReturn(List.of(document));
    when(importer.store(document)).thenReturn(false, true);
    var job = new CollectedAuctionImportJob(source, importer, metrics);

    job.collect();
    job.collect();

    verify(importer, times(2)).store(document);
    verify(importer, times(1)).notifyHeld(document);
    assertThat(runs("success")).isEqualTo(2);
  }

  @Test
  void aFailedHeldNotificationDoesNotStopTheImport() {
    var held =
        new FaxAuctionResultSource.Document(
            "held", "held/fax.tif", 1, Instant.EPOCH, JsonNodeFactory.instance.objectNode());
    var next =
        new FaxAuctionResultSource.Document(
            "next", "next/fax.tif", 1, Instant.EPOCH, JsonNodeFactory.instance.objectNode());
    when(source.configured()).thenReturn(true);
    when(source.documentsAfter("", 100)).thenReturn(List.of(held, next));
    when(importer.store(held)).thenReturn(false);
    when(importer.store(next)).thenReturn(true);
    doThrow(new IllegalStateException("lock timeout")).when(importer).notifyHeld(held);

    new CollectedAuctionImportJob(source, importer, metrics).collect();

    verify(importer).store(next);
    assertThat(runs("success")).isEqualTo(1);
  }

  @Test
  void exportsNothingWhenTheFaxSourceIsNotConfigured() {
    when(source.configured()).thenReturn(false);

    new CollectedAuctionImportJob(source, importer, metrics).collect();

    assertThat(registry.find("greenhouse.scheduled.task.runs").counters()).isEmpty();
  }

  private double runs(String outcome) {
    return registry
        .get("greenhouse.scheduled.task.runs")
        .tags("task", CollectedAuctionImportJob.METRIC_TASK, "outcome", outcome)
        .counter()
        .count();
  }
}
