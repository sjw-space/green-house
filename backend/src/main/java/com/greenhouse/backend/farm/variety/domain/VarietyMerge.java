package com.greenhouse.backend.farm.variety.domain;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** What a merge removed and moved. It is never undone, so this is the only trace of it. */
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "variety_merges")
public class VarietyMerge {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  /** Holds the moved records now; follows them when the kept variety is merged again. */
  @Column(name = "variety_id", nullable = false)
  private Long varietyId;

  @Column(name = "kept_genus", nullable = false, length = 100)
  private String keptGenus;

  @Column(name = "kept_name", nullable = false, length = 150)
  private String keptName;

  @Column(name = "merged_variety_id", nullable = false, unique = true)
  private Long mergedVarietyId;

  @Column(name = "merged_code", nullable = false, length = 50)
  private String mergedCode;

  @Column(name = "merged_genus", nullable = false, length = 100)
  private String mergedGenus;

  @Column(name = "merged_name", nullable = false, length = 150)
  private String mergedName;

  /** Groups that still had plants. {@link #targets} also holds the emptied ones. */
  @Column(name = "orchid_group_count", nullable = false)
  private int orchidGroupCount;

  @Column(name = "sales_item_count", nullable = false)
  private int salesItemCount;

  @Column(name = "inbound_record_count", nullable = false)
  private int inboundRecordCount;

  @Column(length = 200)
  private String reason;

  @Column(name = "merged_by", length = 100)
  private String mergedBy;

  @Column(name = "merged_at", nullable = false)
  private LocalDateTime mergedAt;

  @ElementCollection
  @CollectionTable(name = "variety_merge_targets", joinColumns = @JoinColumn(name = "merge_id"))
  private Set<VarietyMergeTarget> targets = new LinkedHashSet<>();

  public VarietyMerge(
      Variety kept, Variety merged, String reason, String mergedBy, LocalDateTime mergedAt) {
    this.varietyId = kept.getId();
    this.keptGenus = kept.getGenus();
    this.keptName = kept.getName();
    this.mergedVarietyId = merged.getId();
    this.mergedCode = merged.getCode();
    this.mergedGenus = merged.getGenus();
    this.mergedName = merged.getName();
    this.reason = reason;
    this.mergedBy = mergedBy;
    this.mergedAt = mergedAt;
  }

  public void moved(
      Collection<Long> orchidGroupIds,
      int groupsWithPlants,
      Collection<Long> salesItemIds,
      Collection<Long> inboundRecordIds) {
    add(VarietyMergeTarget.Type.ORCHID_GROUP, orchidGroupIds);
    add(VarietyMergeTarget.Type.SALES_SLIP_ITEM, salesItemIds);
    add(VarietyMergeTarget.Type.INBOUND_RECORD, inboundRecordIds);
    this.orchidGroupCount = groupsWithPlants;
    this.salesItemCount = salesItemIds.size();
    this.inboundRecordCount = inboundRecordIds.size();
  }

  private void add(VarietyMergeTarget.Type type, Collection<Long> ids) {
    ids.forEach(id -> targets.add(new VarietyMergeTarget(type, id)));
  }
}
