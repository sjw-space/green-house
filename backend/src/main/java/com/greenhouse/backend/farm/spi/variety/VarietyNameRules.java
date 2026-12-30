package com.greenhouse.backend.farm.spi.variety;

/** Settings that refer to varieties by name. Farm calls this while merging varieties. */
public interface VarietyNameRules {

  void merge(MergedName merged);

  /**
   * @param genus genus of the variety that goes away
   * @param from its name
   * @param to name of the kept variety
   * @param stillUsed another registered variety, of a different genus, is also called {@code from}
   */
  record MergedName(String genus, String from, String to, boolean stillUsed) {}
}
