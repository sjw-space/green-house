package com.greenhouse.backend.farm.api.variety;

/** What a registered variety stands for. */
public enum VarietyKind {
  /** An ordinary cultivar. */
  NAMED,
  /** A cultivar that is kept but has no name yet. It is registered under a number, as 무명-1. */
  UNNAMED,
  /** Slip only: a flower that has no name. */
  SLIP_NAMELESS,
  /** Slip only: the slip names the genus and not the cultivar. */
  SLIP_GENUS,
  /** Slip only: several cultivars of one genus in one line. */
  SLIP_MIXED;

  /**
   * Written on slips when a line cannot name one cultivar. Different flowers share the entry, so it
   * holds no plants, is not listed among the varieties and cannot be merged.
   */
  public boolean slipOnly() {
    return this == SLIP_NAMELESS || this == SLIP_GENUS || this == SLIP_MIXED;
  }
}
