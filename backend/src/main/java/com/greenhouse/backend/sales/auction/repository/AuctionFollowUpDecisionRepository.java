package com.greenhouse.backend.sales.auction.repository;

import com.greenhouse.backend.sales.auction.domain.AuctionFollowUpDecision;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuctionFollowUpDecisionRepository
    extends JpaRepository<AuctionFollowUpDecision, Long> {
  Optional<AuctionFollowUpDecision> findFirstByLotIdOrderByIdDesc(Long lotId);

  @Query(
      "select distinct record.lotId from AuctionFollowUpDecision record where record.lotId in :lotIds")
  List<Long> findReferencedLotIds(@Param("lotIds") Collection<Long> lotIds);
}
