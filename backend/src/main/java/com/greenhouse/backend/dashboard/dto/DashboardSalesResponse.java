package com.greenhouse.backend.dashboard.dto;

/**
 * Completed slip count and amount cover the period; draft and unpaid figures are current totals
 * regardless of sale date.
 */
public record DashboardSalesResponse(
    long completedSlipCount,
    long salesAmount,
    long draftSlipCount,
    long unpaidSlipCount,
    long unpaidAmount) {}
