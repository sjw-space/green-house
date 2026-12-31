package com.greenhouse.backend.farm.variety.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AccessLevel;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** A record that a merge moved to the kept variety. */
@Getter
@EqualsAndHashCode
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Embeddable
public class VarietyMergeTarget {

  public enum Type {
    ORCHID_GROUP,
    SALES_SLIP_ITEM,
    INBOUND_RECORD
  }

  @Enumerated(EnumType.STRING)
  @Column(name = "target_type", nullable = false, length = 30)
  private Type type;

  @Column(name = "target_id", nullable = false)
  private Long targetId;

  public VarietyMergeTarget(Type type, Long targetId) {
    this.type = type;
    this.targetId = targetId;
  }
}
