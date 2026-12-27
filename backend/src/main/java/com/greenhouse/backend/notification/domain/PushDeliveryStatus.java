package com.greenhouse.backend.notification.domain;

/** A delivery is PENDING until it is sent, skipped because already read, or given up. */
public enum PushDeliveryStatus {
  PENDING,
  SENT,
  SKIPPED,
  FAILED
}
