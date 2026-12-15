package com.greenhouse.backend.sales.auction.domain;

/**
 * Former lot status. Only status history rows written before ADR-005 P4 carry it; the stage,
 * quantities and review items replaced it. Values stay so that old rows keep loading.
 */
public enum AuctionLotStatus {
  SHIPPED,
  WAITING,
  IN_PROGRESS,
  SOLD,
  PARTIALLY_SOLD,
  FAILED,
  REAUCTION_WAITING,
  RETURN_INFERRED,
  PARTIALLY_RETURNED,
  RETURNED,
  QUANTITY_MISMATCH,
  REVIEW_REQUIRED,
  CANCELLED,
  DISPOSED
}
