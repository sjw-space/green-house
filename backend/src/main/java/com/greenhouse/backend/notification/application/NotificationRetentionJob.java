package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@ConditionalOnProperty(
    name = "notification.retention.enabled",
    havingValue = "true",
    matchIfMissing = true)
class NotificationRetentionJob {

  static final String METRIC_TASK = "notification-retention";

  private final NotificationRetentionService retention;
  private final ScheduledTaskMetrics metrics;

  NotificationRetentionJob(NotificationRetentionService retention, ScheduledTaskMetrics metrics) {
    this.retention = retention;
    this.metrics = metrics;
    metrics.register(METRIC_TASK);
  }

  @Scheduled(cron = "${notification.retention.cron:0 30 4 * * *}", zone = "Asia/Seoul")
  public void deleteExpired() {
    int deleted;
    try {
      deleted = retention.deleteExpired();
    } catch (RuntimeException exception) {
      metrics.recordFailure(METRIC_TASK);
      throw exception;
    }
    metrics.record(METRIC_TASK, 1, 0);
    if (deleted > 0) log.info("보존 기간이 지난 알림 삭제 count={}", deleted);
  }
}
