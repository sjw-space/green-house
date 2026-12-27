package com.greenhouse.backend.sales.auction.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionAutoMatchService.AutoMatchResult;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.OptionalInt;
import org.junit.jupiter.api.Test;

class CollectedAuctionImportJobTest {

  private final SimpleMeterRegistry registry = new SimpleMeterRegistry();
  private final ScheduledTaskMetrics metrics =
      new ScheduledTaskMetrics(
          registry, Clock.fixed(Instant.parse("2026-12-14T00:00:00Z"), ZoneOffset.UTC));
  private final FaxAuctionResultSource source = mock(FaxAuctionResultSource.class);
  private final CollectedAuctionImportService importer = mock(CollectedAuctionImportService.class);
  private final CollectedAuctionAutoMatchService autoMatch =
      mock(CollectedAuctionAutoMatchService.class);

  @Test
  void countsUnavailableSourceAsFailedRun() {
    when(source.configured()).thenReturn(true);
    when(source.documentsAfter("", 100))
        .thenReturn(List.of())
        .thenThrow(new FaxAuctionResultSource.Unavailable(new RuntimeException("down")));
    var job = job(false, false);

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
    when(importer.store(document)).thenReturn(OptionalInt.empty(), OptionalInt.of(0));
    var job = job(false, false);

    job.collect();
    job.collect();

    verify(importer, times(2)).store(document);
    assertThat(runs("success")).isEqualTo(2);
  }

  @Test
  void exportsNothingWhenTheFaxSourceIsNotConfigured() {
    when(source.configured()).thenReturn(false);

    job(false, false).collect();

    assertThat(registry.find("greenhouse.scheduled.task.runs").counters()).isEmpty();
  }

  @Test
  void autoMatchesOnlyAfterNewRowsWhenEnabledOutsideTheDemo() {
    var document =
        new FaxAuctionResultSource.Document(
            "new", "new/fax.tif", 1, Instant.EPOCH, JsonNodeFactory.instance.objectNode());
    when(source.configured()).thenReturn(true);
    when(source.documentsAfter("", 100)).thenReturn(List.of(document));
    when(importer.store(document)).thenReturn(OptionalInt.of(3), OptionalInt.of(0));
    when(autoMatch.autoMatchArrivals()).thenReturn(new AutoMatchResult(2, 1, 1, false));
    var job = job(true, false);

    job.collect();
    // The next pass reads the same document again and stores nothing new.
    job.collect();

    verify(autoMatch, times(1)).autoMatchArrivals();
    assertThat(runs(CollectedAuctionImportJob.AUTO_MATCH_METRIC_TASK, "success")).isEqualTo(1);

    when(importer.store(document)).thenReturn(OptionalInt.of(3));
    job(false, false).collect();
    job(true, true).collect();
    verifyNoMoreInteractions(autoMatch);
  }

  @Test
  void aFailedAutoMatchLeavesTheImportSuccessful() {
    var document =
        new FaxAuctionResultSource.Document(
            "new", "new/fax.tif", 1, Instant.EPOCH, JsonNodeFactory.instance.objectNode());
    when(source.configured()).thenReturn(true);
    when(source.documentsAfter("", 100)).thenReturn(List.of(document));
    when(importer.store(document)).thenReturn(OptionalInt.of(1));
    when(autoMatch.autoMatchArrivals()).thenThrow(new IllegalStateException("rules"));

    job(true, false).collect();

    assertThat(runs("success")).isEqualTo(1);
    assertThat(runs(CollectedAuctionImportJob.AUTO_MATCH_METRIC_TASK, "failure")).isEqualTo(1);
  }

  private CollectedAuctionImportJob job(boolean autoMatchEnabled, boolean demo) {
    return new CollectedAuctionImportJob(
        source, importer, autoMatch, autoMatchEnabled, demo, metrics);
  }

  private double runs(String outcome) {
    return runs(CollectedAuctionImportJob.METRIC_TASK, outcome);
  }

  private double runs(String task, String outcome) {
    return registry
        .get("greenhouse.scheduled.task.runs")
        .tags("task", task, "outcome", outcome)
        .counter()
        .count();
  }
}
