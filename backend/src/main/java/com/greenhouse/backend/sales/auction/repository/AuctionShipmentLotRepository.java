package com.greenhouse.backend.sales.auction.repository;

import com.greenhouse.backend.sales.auction.domain.AuctionFollowUpMethod;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuctionShipmentLotRepository
    extends JpaRepository<AuctionShipmentLot, Long>, AuctionShipmentLotRepositoryCustom {

  @Query(
      """
      select lot.id as id,
             lot.followUpMethod as followUpMethod, lot.soldQuantity as soldQuantity, lot.waitingQuantity as waitingQuantity,
             lot.returnedQuantity as returnedQuantity
      from AuctionShipmentLot lot where lot.id in :ids
      """)
  List<LotSummaryRow> findSummariesByIdIn(@Param("ids") Collection<Long> ids);

  interface LotSummaryRow {
    Long getId();

    AuctionFollowUpMethod getFollowUpMethod();

    Integer getSoldQuantity();

    Integer getWaitingQuantity();

    Integer getReturnedQuantity();
  }

  @Query(
      """
      select lot.id as lotId, lot.shippedQuantity as shippedQuantity from AuctionShipmentLot lot
      where lot.id in :ids
      """)
  List<LotShippedQuantityRow> findShippedQuantitiesByIdIn(@Param("ids") Collection<Long> ids);

  interface LotShippedQuantityRow {
    Long getLotId();

    Integer getShippedQuantity();
  }

  @Query(
      """
      select lot.id as lotId, lot.shipment.id as shipmentId from AuctionShipmentLot lot
      where lot.shipment.id in :shipmentIds
      """)
  List<LotShipmentIdRow> findLotShipmentIds(@Param("shipmentIds") Collection<Long> shipmentIds);

  interface LotShipmentIdRow {
    Long getLotId();

    Long getShipmentId();
  }

  /**
   * How many lots the unfiltered list shows before this one, in the order of {@link #search}. The
   * first date condition repeats the second so the date index bounds the count.
   */
  @Query(
      """
      select (select count(ahead.id) from AuctionShipmentLot ahead join ahead.shipment aheadShipment
              where aheadShipment.shipmentDate >= shipment.shipmentDate
                and (aheadShipment.shipmentDate > shipment.shipmentDate or ahead.id > lot.id))
      from AuctionShipmentLot lot join lot.shipment shipment where lot.id = :id
      """)
  Optional<Long> findListPosition(@Param("id") Long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select lot from AuctionShipmentLot lot where lot.shipment.id = :shipmentId order by lot.id")
  List<AuctionShipmentLot> findAllForUpdateByShipmentId(@Param("shipmentId") Long shipmentId);

  @Query(
      """
			select distinct lot.shipment.id from AuctionShipmentLot lot
			where lot.shipment.id in :shipmentIds
			  and (lot.followUpMethod is not null
			       or lot.disposedQuantity <> 0
			       or lot.soldQuantity <> 0
			       or lot.returnedQuantity <> 0
			       or exists (
			         select attempt.id from AuctionAttempt attempt
			         where attempt.shipmentLot = lot
			           and (attempt.resultLines is empty
			                or exists (
			                  select line.id from AuctionResultLine line
			                  where line.auctionAttempt = attempt
			                    and (line.inferredFailureInitialQuantity is null
			                         or line.inferredFailureConfirmedAt is not null
			                         or line.quantity > 0))))
			       or lot.statusHistory is not empty)
			""")
  List<Long> findNonCancelableShipmentIds(@Param("shipmentIds") Collection<Long> shipmentIds);

  @EntityGraph(attributePaths = {"shipment"})
  @Query(
      """
      select lot from AuctionShipmentLot lot join lot.shipment shipment
      where shipment.auctionHouseId in :partners
        and shipment.shipmentDate between :from and :to
        and lot.waitingQuantity > 0
      order by shipment.shipmentDate desc, lot.id
      """)
  List<AuctionShipmentLot> findCollectedCandidates(
      @Param("partners") Collection<Long> partners,
      @Param("from") LocalDate from,
      @Param("to") LocalDate to,
      Pageable page);

  @EntityGraph(attributePaths = {"shipment"})
  @Query(
      """
      select lot from AuctionShipmentLot lot join lot.shipment shipment
      where shipment.auctionHouseId = :partnerId and shipment.shipmentDate between :from and :to
      order by shipment.shipmentDate, shipment.id, lot.id
      """)
  List<AuctionShipmentLot> findWorkspaceLots(
      long partnerId, LocalDate from, LocalDate to, Pageable page);

  @EntityGraph(attributePaths = {"shipment"})
  @Query(
      """
      select lot from AuctionShipmentLot lot join lot.shipment shipment
      where shipment.id in :shipmentIds order by shipment.shipmentDate, shipment.id, lot.id
      """)
  List<AuctionShipmentLot> findWorkspaceLotsByShipments(List<Long> shipmentIds, Pageable page);

  @Query(
      """
      select lot.id from AuctionShipmentLot lot join lot.shipment shipment
      where shipment.auctionHouseId = :partnerId
        and shipment.shipmentDate >= :from and shipment.shipmentDate < :before
      order by lot.id
      """)
  List<Long> findRoundLotIds(long partnerId, LocalDate from, LocalDate before, Pageable page);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select lot from AuctionShipmentLot lot where lot.id in :ids order by lot.id")
  List<AuctionShipmentLot> lockRoundLots(Collection<Long> ids);

  @Query(
      """
      select distinct lot from AuctionShipmentLot lot
        join fetch lot.shipment left join fetch lot.attempts
      where lot.id in :ids order by lot.id
      """)
  List<AuctionShipmentLot> findRoundLotsWithAttempts(Collection<Long> ids);

  /**
   * Lots that may have outlived their auction window: a remainder is waiting, no farm return or
   * disposal was decided and no expiry item exists yet.
   */
  @Query(
      """
      select lot.id as lotId, shipment.auctionHouseId as partnerId,
             shipment.shipmentDate as shipmentDate
      from AuctionShipmentLot lot join lot.shipment shipment
      where lot.waitingQuantity > 0
        and shipment.shipmentDate <= :shippedOnOrBefore
        and (lot.followUpMethod is null
             or lot.followUpMethod = com.greenhouse.backend.sales.auction.domain.AuctionFollowUpMethod.REAUCTION)
        and not exists (
          select item.id from AuctionLotReviewItem item
          where item.lot = lot
            and item.reviewType = com.greenhouse.backend.sales.auction.domain.AuctionLotReviewType.WINDOW_EXPIRED)
      order by lot.id
      """)
  List<WindowExpiryCandidate> findWindowExpiryCandidates(
      @Param("shippedOnOrBefore") LocalDate shippedOnOrBefore, Pageable page);

  interface WindowExpiryCandidate {
    Long getLotId();

    Long getPartnerId();

    LocalDate getShipmentDate();
  }

  @Query(
      """
      select distinct lot from AuctionShipmentLot lot left join fetch lot.reviewItems
      where lot.id in :ids order by lot.id
      """)
  List<AuctionShipmentLot> findWithReviewItemsByIdIn(@Param("ids") Collection<Long> ids);

  @EntityGraph(attributePaths = {"shipment"})
  List<AuctionShipmentLot> findAllByOrderByIdDesc();

  @EntityGraph(attributePaths = {"shipment"})
  Optional<AuctionShipmentLot> findWithDetailsById(Long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  // Lock only the lot root; a shipment fetch graph would also introduce parent row locks.
  @Query("select lot from AuctionShipmentLot lot where lot.id = :id")
  Optional<AuctionShipmentLot> findForUpdateById(@Param("id") Long id);
}
