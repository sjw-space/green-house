package com.greenhouse.backend.sales.auction.domain;

import com.greenhouse.backend.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Set;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * A review a lot needs, with the record that closed it. Opened and closed only through {@link
 * AuctionShipmentLot} so the lot lock covers every change.
 */
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "auction_lot_review_items")
public class AuctionLotReviewItem extends BaseEntity {

  @Id
  @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "auction_lot_review_items_id_seq")
  @SequenceGenerator(
      name = "auction_lot_review_items_id_seq",
      sequenceName = "auction_lot_review_items_id_seq",
      allocationSize = 50)
  private Long id;

  @Version
  @Column(nullable = false)
  private Long version;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "lot_id", nullable = false)
  private AuctionShipmentLot lot;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "result_line_id")
  private AuctionResultLine resultLine;

  @Enumerated(EnumType.STRING)
  @Column(name = "review_type", nullable = false, length = 32)
  private AuctionLotReviewType reviewType;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  private AuctionLotReviewStatus status;

  @Column(columnDefinition = "text", nullable = false)
  private String reason;

  @Column(name = "opened_at", nullable = false)
  private LocalDateTime openedAt;

  @Column(name = "opened_by", columnDefinition = "text")
  private String openedBy;

  /** Last day of the auction window that expired; only for {@code WINDOW_EXPIRED}. */
  @Column(name = "window_end_date")
  private LocalDate windowEndDate;

  /**
   * Matching rules version whose round limit decided the window; only for {@code WINDOW_EXPIRED}.
   */
  @Column(name = "rule_version")
  private Long ruleVersion;

  @Column(name = "resolved_at")
  private LocalDateTime resolvedAt;

  @Column(name = "resolved_by", columnDefinition = "text")
  private String resolvedBy;

  @Enumerated(EnumType.STRING)
  @Column(length = 32)
  private AuctionLotReviewResolution resolution;

  @Column(name = "resolution_note", columnDefinition = "text")
  private String resolutionNote;

  AuctionLotReviewItem(
      AuctionShipmentLot lot,
      AuctionResultLine resultLine,
      AuctionLotReviewType reviewType,
      String reason,
      String openedBy,
      LocalDateTime openedAt) {
    this.lot = lot;
    this.resultLine = resultLine;
    this.reviewType = reviewType;
    this.reason = reason;
    this.openedBy = openedBy;
    this.openedAt = openedAt;
    this.status = AuctionLotReviewStatus.OPEN;
  }

  static AuctionLotReviewItem windowExpired(
      AuctionShipmentLot lot, LocalDate windowEndDate, long ruleVersion, LocalDateTime at) {
    var item =
        new AuctionLotReviewItem(
            lot, null, AuctionLotReviewType.WINDOW_EXPIRED, "경매 기간 만료 반환 추정", null, at);
    item.windowEndDate = windowEndDate;
    item.ruleVersion = ruleVersion;
    return item;
  }

  public boolean isOpen() {
    return status == AuctionLotReviewStatus.OPEN;
  }

  void resolve(AuctionLotReviewResolution resolution, String actor, String note, LocalDateTime at) {
    if (!isOpen()) return;
    this.status = AuctionLotReviewStatus.RESOLVED;
    this.resolution = resolution;
    this.resolvedBy = actor;
    this.resolutionNote = note;
    this.resolvedAt = at;
  }

  /** Undoes a closure by an auction result that was later released. */
  void reopenAfterResultReleased() {
    reopenIfResolvedBy(Set.of(AuctionLotReviewResolution.RESULT));
  }

  /** Undoes a closure that only held while nothing of the lot was left unsold. */
  void reopenAfterQuantityRaised() {
    reopenIfResolvedBy(
        Set.of(AuctionLotReviewResolution.RESULT, AuctionLotReviewResolution.QUANTITY_ADJUSTMENT));
  }

  private void reopenIfResolvedBy(Set<AuctionLotReviewResolution> resolutions) {
    if (status != AuctionLotReviewStatus.RESOLVED || !resolutions.contains(resolution)) return;
    status = AuctionLotReviewStatus.OPEN;
    resolution = null;
    resolvedBy = null;
    resolutionNote = null;
    resolvedAt = null;
  }

  void dismiss(String actor, String note, LocalDateTime at) {
    this.status = AuctionLotReviewStatus.DISMISSED;
    this.resolvedBy = actor;
    this.resolutionNote = note;
    this.resolvedAt = at;
  }
}
