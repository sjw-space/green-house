package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushResult;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Sends due pushes every few seconds while Web Push is configured. */
@Slf4j
@Component
@ConditionalOnProperty(
    name = "notification.push.delivery.enabled",
    havingValue = "true",
    matchIfMissing = true)
class PushDeliveryJob {

  static final String METRIC_TASK = "push-delivery";

  /** Bounds one run; the rest goes in the next run a few seconds later. */
  static final int MAX_BATCHES = 10;

  private final PushDeliveryService delivery;
  private final PushProperties properties;
  private final ScheduledTaskMetrics metrics;

  PushDeliveryJob(
      PushDeliveryService delivery, PushProperties properties, ScheduledTaskMetrics metrics) {
    this.delivery = delivery;
    this.properties = properties;
    this.metrics = metrics;
    if (properties.enabled()) metrics.register(METRIC_TASK);
  }

  @Scheduled(fixedDelayString = "${notification.push.delivery.delay-ms:10000}")
  public void deliverDue() {
    if (!properties.enabled()) return;
    int attempted = 0;
    int failed = 0;
    try {
      for (int batch = 0; batch < MAX_BATCHES; batch++) {
        var due = delivery.due();
        for (var item : due) {
          if (Thread.currentThread().isInterrupted()) return;
          var outcome = delivery.deliver(item);
          if (outcome == null) continue;
          attempted++;
          if (outcome != PushResult.Outcome.DELIVERED && outcome != PushResult.Outcome.GONE)
            failed++;
        }
        if (due.size() < PushDeliveryService.BATCH) break;
      }
    } catch (RuntimeException exception) {
      metrics.recordFailure(METRIC_TASK);
      throw exception;
    }
    metrics.record(METRIC_TASK, attempted, failed);
  }
}
