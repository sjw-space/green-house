package com.greenhouse.backend.common.observability;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import java.util.EnumMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Component;

/**
 * Run results of scheduled tasks, exported as {@code greenhouse_scheduled_task_runs_total} and
 * {@code greenhouse_scheduled_task_last_success_timestamp_seconds}.
 *
 * <p>Tasks catch per-item failures and keep going, so an uncaught exception alone does not show a
 * failed run. Each task reports how many items it attempted and how many failed.
 */
@Component
public class ScheduledTaskMetrics {

  public enum Outcome {
    SUCCESS,
    PARTIAL_FAILURE,
    FAILURE;

    static Outcome of(int attempted, int failed) {
      if (failed == 0) return SUCCESS;
      return failed < attempted ? PARTIAL_FAILURE : FAILURE;
    }

    String tag() {
      return name().toLowerCase();
    }
  }

  private final MeterRegistry registry;
  private final Clock clock;
  private final Map<String, Task> tasks = new ConcurrentHashMap<>();

  public ScheduledTaskMetrics(MeterRegistry registry, Clock clock) {
    this.registry = registry;
    this.clock = clock;
  }

  /** Registers every outcome at zero so the first failure is visible as an increase. */
  public void register(String task) {
    tasks.computeIfAbsent(task, this::create);
  }

  /** Records a run in which {@code failed} of {@code attempted} items failed. */
  public Outcome record(String task, int attempted, int failed) {
    var outcome = Outcome.of(attempted, failed);
    var meters = tasks.computeIfAbsent(task, this::create);
    meters.runs.get(outcome).increment();
    if (outcome == Outcome.SUCCESS) meters.lastSuccessEpochMillis.set(clock.millis());
    return outcome;
  }

  /** Records a run that ended with an uncaught exception. */
  public void recordFailure(String task) {
    tasks.computeIfAbsent(task, this::create).runs.get(Outcome.FAILURE).increment();
  }

  private Task create(String task) {
    var runs = new EnumMap<Outcome, Counter>(Outcome.class);
    for (var outcome : Outcome.values()) {
      runs.put(
          outcome,
          Counter.builder("greenhouse.scheduled.task.runs")
              .description("Scheduled task runs by outcome")
              .tag("task", task)
              .tag("outcome", outcome.tag())
              .register(registry));
    }
    var lastSuccess = new AtomicLong();
    Gauge.builder(
            "greenhouse.scheduled.task.last.success.timestamp", lastSuccess, v -> v.get() / 1000.0)
        .description("Epoch seconds of the last fully successful run since startup; 0 if none")
        .baseUnit("seconds")
        .tag("task", task)
        .register(registry);
    return new Task(runs, lastSuccess);
  }

  private record Task(Map<Outcome, Counter> runs, AtomicLong lastSuccessEpochMillis) {}
}
