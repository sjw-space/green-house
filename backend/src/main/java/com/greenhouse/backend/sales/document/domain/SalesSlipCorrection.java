package com.greenhouse.backend.sales.document.domain;

import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.RemovedLot;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** What a correction of a completed slip changed. Rows are only added. */
@Getter
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "sales_slip_corrections")
public class SalesSlipCorrection {

  @Id
  @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "sales_slip_corrections_id_seq")
  @SequenceGenerator(
      name = "sales_slip_corrections_id_seq",
      sequenceName = "sales_slip_corrections_id_seq",
      allocationSize = 50)
  private Long id;

  @Column(name = "sales_slip_id", nullable = false)
  private Long salesSlipId;

  @Column(name = "correction_no", nullable = false)
  private Integer correctionNo;

  @Column(name = "corrected_at", nullable = false)
  private LocalDateTime correctedAt;

  @Column(name = "corrected_by", columnDefinition = "text")
  private String correctedBy;

  @Column(nullable = false, length = 500)
  private String reason;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(nullable = false, columnDefinition = "jsonb")
  private List<SalesSlipCorrectionChange> changes;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "removed_lots", nullable = false, columnDefinition = "jsonb")
  private List<RemovedLot> removedLots;

  public SalesSlipCorrection(
      Long salesSlipId,
      int correctionNo,
      LocalDateTime correctedAt,
      String correctedBy,
      String reason,
      List<SalesSlipCorrectionChange> changes,
      List<RemovedLot> removedLots) {
    if (reason == null || reason.isBlank()) throw new IllegalArgumentException("정정 사유가 필요합니다.");
    if (changes.isEmpty()) throw new IllegalArgumentException("바뀐 값이 없습니다.");
    this.salesSlipId = salesSlipId;
    this.correctionNo = correctionNo;
    this.correctedAt = correctedAt;
    this.correctedBy = correctedBy;
    this.reason = reason.trim();
    this.changes = List.copyOf(changes);
    this.removedLots = List.copyOf(removedLots);
  }
}
