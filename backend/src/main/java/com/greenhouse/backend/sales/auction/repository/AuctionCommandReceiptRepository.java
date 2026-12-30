package com.greenhouse.backend.sales.auction.repository;

import com.greenhouse.backend.sales.auction.domain.AuctionCommandReceipt;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuctionCommandReceiptRepository
    extends JpaRepository<AuctionCommandReceipt, Long> {
  Optional<AuctionCommandReceipt> findByLotIdAndCommandTypeAndRequestKey(
      Long lotId, String commandType, String requestKey);

  @Query(
      "select distinct record.lotId from AuctionCommandReceipt record where record.lotId in :lotIds")
  List<Long> findReferencedLotIds(@Param("lotIds") Collection<Long> lotIds);
}
