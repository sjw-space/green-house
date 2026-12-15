package com.greenhouse.backend.sales.api.document;

import java.time.LocalDate;

public interface SalesMetricsApi {

  long sumSales(LocalDate from, LocalDate to);

  /** Completed direct-outbound and auction-shipment slips whose sale date is in the period. */
  long countCompletedSlips(LocalDate from, LocalDate to);

  /** Draft slips of any date; their quantities are reserved but not yet deducted. */
  long countDraftSlips();

  /** Completed slips of any date that still have a remaining amount. */
  Outstanding outstanding();

  public record Outstanding(long slipCount, long amount) {}
}
