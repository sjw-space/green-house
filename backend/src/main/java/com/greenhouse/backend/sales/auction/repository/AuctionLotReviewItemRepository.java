package com.greenhouse.backend.sales.auction.repository;

import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewItem;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewType;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuctionLotReviewItemRepository extends JpaRepository<AuctionLotReviewItem, Long> {

  /**
   * Result lines whose proceeds may not be confirmed: an open item is linked to the line, or its
   * lot has an open item of a type that blocks every result of the lot.
   */
  @Query(
      """
      select distinct line.id from AuctionResultLine line
        join line.auctionAttempt attempt
      where line.id in :ids
        and exists (
          select item.id from AuctionLotReviewItem item
          where item.status = :open
            and (item.resultLine = line
                 or (item.lot = attempt.shipmentLot and item.reviewType in :lotTypes)))
      """)
  List<Long> findReviewBlockedResultLineIds(
      @Param("ids") Collection<Long> ids,
      @Param("open") AuctionLotReviewStatus open,
      @Param("lotTypes") Collection<AuctionLotReviewType> lotTypes);

  /** Ids among the given ones whose item is still open. */
  @Query(
      "select item.id from AuctionLotReviewItem item where item.id in :ids and item.status = :open")
  List<Long> findOpenIdsIn(
      @Param("ids") Collection<Long> ids, @Param("open") AuctionLotReviewStatus open);

  @Query("select item.id from AuctionLotReviewItem item where item.id in :ids")
  List<Long> findExistingIdsIn(@Param("ids") Collection<Long> ids);

  @Query(
      "select item from AuctionLotReviewItem item join fetch item.lot lot"
          + " join fetch lot.shipment where item.id in :ids")
  List<AuctionLotReviewItem> findAllWithLotByIdIn(@Param("ids") Collection<Long> ids);

  default List<Long> findReviewBlockedResultLineIds(Collection<Long> ids) {
    return findReviewBlockedResultLineIds(
        ids, AuctionLotReviewStatus.OPEN, AuctionLotReviewType.lotProceedsBlockers());
  }
}
