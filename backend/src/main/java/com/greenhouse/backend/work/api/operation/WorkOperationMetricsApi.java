package com.greenhouse.backend.work.api.operation;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/** Work-owned read contracts; storage and query implementation remain internal. */
public interface WorkOperationMetricsApi {

  Summary getSummary(LocalDate from, LocalDate to);

  Map<Long, LocalDate> getLatestWorkDates(Collection<Long> orchidGroupIds);

  /**
   * Open operation counts and the latest operations that were not canceled or voided, newest
   * planned start first. {@code recentLimit} must be between 1 and 20.
   */
  Board getBoard(int recentLimit);

  public record Board(
      long inProgressCount,
      long plannedCount,
      LocalDate latestCompletedWorkDate,
      List<RecentRecord> recentRecords) {
    public Board {
      recentRecords = List.copyOf(recentRecords);
    }
  }

  public record Summary(
      long totalCount,
      long movementCount,
      long statusCount,
      LocalDate latestWorkDate,
      List<TypeCount> typeCounts,
      List<RecentRecord> recentRecords) {
    public Summary {
      typeCounts = List.copyOf(typeCounts);
      recentRecords = List.copyOf(recentRecords);
    }
  }

  public record TypeCount(String name, long count) {}

  public record RecentRecord(
      Long id,
      LocalDate workDate,
      String workType,
      WorkTypeTemplate workTypeTemplate,
      String title,
      WorkSourceScopeType sourceScopeType,
      String worker,
      String memo,
      WorkOperationStatus status) {}
}
