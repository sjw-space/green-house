package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.sales.api.auction.AuctionMetricsApi;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class AuctionMetricsReader implements AuctionMetricsApi {

  private final AuctionShipmentLotRepository lotRepository;

  @Override
  public Backlog getBacklog() {
    var row = lotRepository.summarizeBacklog();
    return new Backlog(
        row.waitingQuantity(), row.reviewRequiredLotCount(), row.returnPendingLotCount());
  }
}
