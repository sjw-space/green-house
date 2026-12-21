package com.greenhouse.backend.sales.auction.repository;

import com.greenhouse.backend.sales.auction.domain.AuctionResultLine;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuctionResultLineRepository extends JpaRepository<AuctionResultLine, Long> {

  @Query(
      "select line from AuctionResultLine line join fetch line.auctionAttempt attempt "
          + "join fetch attempt.shipmentLot lot join fetch lot.shipment where line.id in :ids")
  List<AuctionResultLine> findAllWithLotByIdIn(@Param("ids") Collection<Long> ids);

  /** Inferred-failure lines among the given ids that still wait for a decision. */
  @Query(
      "select line.id from AuctionResultLine line where line.id in :ids"
          + " and line.inferredFailureInitialQuantity is not null"
          + " and line.inferredFailureConfirmedAt is null and line.inferredFailureDismissedAt is null"
          + " and line.quantity > 0")
  List<Long> findUndecidedInferredFailureIdsIn(@Param("ids") Collection<Long> ids);

  @Query("select line.id from AuctionResultLine line where line.id in :ids")
  List<Long> findExistingIdsIn(@Param("ids") Collection<Long> ids);

  @Query(
      "select coalesce(sum(line.amount), 0) from AuctionResultLine line "
          + "where line.auctionAttempt.shipmentLot.id in :lotIds")
  long sumGrossAmountByLotIds(@Param("lotIds") Collection<Long> lotIds);

  String LOT_RESULTS =
      """
      select attempt.shipmentLot.id, line.auctionDate, coalesce(sum(line.amount), 0),
          coalesce(sum(case when line.amount > 0 then line.quantity else 0 end), 0)
      from AuctionResultLine line
      join line.auctionAttempt attempt
      """;

  @Query(
      LOT_RESULTS
          + "where attempt.shipmentLot.id in :lotIds group by attempt.shipmentLot.id, line.auctionDate")
  List<Object[]> sumResultsByLotIds(@Param("lotIds") Collection<Long> lotIds);

  @Query(
      LOT_RESULTS
          + "where line.auctionDate >= :from and line.auctionDate <= :to "
          + "group by attempt.shipmentLot.id, line.auctionDate")
  List<Object[]> sumResultsByAuctionDate(@Param("from") LocalDate from, @Param("to") LocalDate to);

  String READ_ROWS =
      """
      select new com.greenhouse.backend.sales.auction.repository.AuctionResultReadRow(
          line.id, lot.id, shipment.auctionHouseId, line.auctionDate, shipment.shipmentDate,
          lot.varietyName, lot.shipmentGrade, line.quantity, line.unitPrice, line.amount)
      from AuctionResultLine line
      join line.auctionAttempt attempt
      join attempt.shipmentLot lot
      join lot.shipment shipment
      """;

  @Query(READ_ROWS + "where line.id in :ids")
  List<AuctionResultReadRow> findReadRowsByIdIn(@Param("ids") Collection<Long> ids);
}
