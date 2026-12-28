package com.greenhouse.backend.sales.auction.repository;

import com.greenhouse.backend.sales.auction.domain.AuctionReturnArrival;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuctionReturnArrivalRepository extends JpaRepository<AuctionReturnArrival, Long> {
  Optional<AuctionReturnArrival> findByIdAndLotId(Long id, Long lotId);

  boolean existsByLotIdAndCanceledAtIsNull(Long lotId);

  @Query(
      "select distinct arrival.lotId from AuctionReturnArrival arrival where arrival.lotId in :lotIds and arrival.canceledAt is null")
  List<Long> findLotIdsWithValidArrivals(Collection<Long> lotIds);

  Page<AuctionReturnArrival> findByLotId(Long lotId, Pageable pageable);

  @Query(
      "select max(arrival.arrivalDate) from AuctionReturnArrival arrival where arrival.lotId = :lotId and arrival.canceledAt is null")
  LocalDate latestValidArrivalDate(Long lotId);

  @Query(
      "select distinct record.lotId from AuctionReturnArrival record where record.lotId in :lotIds")
  List<Long> findReferencedLotIds(@Param("lotIds") Collection<Long> lotIds);
}
