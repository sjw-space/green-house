package com.greenhouse.backend.common.observability;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Outcomes of slip photo registration: image preparation and AI reading. Exported as {@code
 * greenhouse_slip_image_preparation_seconds}, {@code greenhouse_slip_reading_seconds}, {@code
 * greenhouse_slip_reading_photos_total} and {@code greenhouse_slip_reading_links_total}, with one
 * structured log line per call.
 *
 * <p>Nothing here stores images, partner names or item text. Drafts are kept only in the browser
 * until saved, so these records are the only trace of failed or abandoned readings.
 */
@Component
public class SlipPhotoObservations {
  private static final Logger log = LoggerFactory.getLogger(SlipPhotoObservations.class);

  private final MeterRegistry registry;

  public SlipPhotoObservations(MeterRegistry registry) {
    this.registry = registry;
  }

  /** Summary of one processed photo. */
  public record Preparation(int documents, int tables, int warnings, boolean reviewRequired) {
    String outcome() {
      if (documents == 0) return "no_document";
      return reviewRequired ? "review_required" : "success";
    }
  }

  /** Summary of one reading request; counts are per photo, links per partner and item. */
  public record Reading(
      int photos,
      int read,
      int needsReview,
      int unreadable,
      int partnersLinked,
      int partnersUnlinked,
      int varietiesLinked,
      int varietiesUnlinked) {}

  public void prepared(Preparation preparation, long elapsedNanos) {
    timer("greenhouse.slip.image.preparation", "Slip photo preparation", preparation.outcome())
        .record(elapsedNanos, TimeUnit.NANOSECONDS);
    log.info(
        "event=SLIP_IMAGE_PREPARED outcome={} durationMs={} documents={} tables={} warnings={}",
        preparation.outcome(),
        TimeUnit.NANOSECONDS.toMillis(elapsedNanos),
        preparation.documents(),
        preparation.tables(),
        preparation.warnings());
  }

  public void preparationFailed(String code, long elapsedNanos) {
    String outcome = tag(code);
    timer("greenhouse.slip.image.preparation", "Slip photo preparation", outcome)
        .record(elapsedNanos, TimeUnit.NANOSECONDS);
    log.warn(
        "event=SLIP_IMAGE_PREPARED outcome={} durationMs={}",
        outcome,
        TimeUnit.NANOSECONDS.toMillis(elapsedNanos));
  }

  public void read(String requestId, Reading reading, long elapsedNanos) {
    timer("greenhouse.slip.reading", "Slip photo reading requests", "success")
        .record(elapsedNanos, TimeUnit.NANOSECONDS);
    photos("read", reading.read());
    photos("needs_review", reading.needsReview());
    photos("unreadable", reading.unreadable());
    links("partner", "linked", reading.partnersLinked());
    links("partner", "unlinked", reading.partnersUnlinked());
    links("variety", "linked", reading.varietiesLinked());
    links("variety", "unlinked", reading.varietiesUnlinked());
    log.info(
        "event=SLIP_READING_COMPLETED outcome=success requestId={} durationMs={} photos={}"
            + " read={} needsReview={} unreadable={} partnersUnlinked={} varietiesLinked={}"
            + " varietiesUnlinked={}",
        requestId,
        TimeUnit.NANOSECONDS.toMillis(elapsedNanos),
        reading.photos(),
        reading.read(),
        reading.needsReview(),
        reading.unreadable(),
        reading.partnersUnlinked(),
        reading.varietiesLinked(),
        reading.varietiesUnlinked());
  }

  public void readingFailed(String requestId, String code, int photos, long elapsedNanos) {
    String outcome = tag(code);
    timer("greenhouse.slip.reading", "Slip photo reading requests", outcome)
        .record(elapsedNanos, TimeUnit.NANOSECONDS);
    log.warn(
        "event=SLIP_READING_COMPLETED outcome={} requestId={} durationMs={} photos={}",
        outcome,
        requestId,
        TimeUnit.NANOSECONDS.toMillis(elapsedNanos),
        photos);
  }

  private Timer timer(String name, String description, String outcome) {
    return Timer.builder(name).description(description).tag("outcome", outcome).register(registry);
  }

  private void photos(String result, int count) {
    if (count == 0) return;
    Counter.builder("greenhouse.slip.reading.photos")
        .description("Photos read by result")
        .tag("result", result)
        .register(registry)
        .increment(count);
  }

  private void links(String kind, String result, int count) {
    if (count == 0) return;
    Counter.builder("greenhouse.slip.reading.links")
        .description("Partner and variety links proposed by reading")
        .tag("kind", kind)
        .tag("result", result)
        .register(registry)
        .increment(count);
  }

  /** Error codes are fixed constants, so the tag set stays bounded. */
  private static String tag(String code) {
    if (code == null || !code.matches("[A-Z][A-Z0-9_]{0,63}")) return "error";
    return code.toLowerCase(Locale.ROOT);
  }
}
