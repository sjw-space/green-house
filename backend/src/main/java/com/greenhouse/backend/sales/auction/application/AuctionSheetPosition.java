package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Current;
import io.swagger.v3.oas.annotations.media.Schema;

/** Where a collected result is printed on its result sheet. */
public record AuctionSheetPosition(
    @Schema(description = "결과지 문서") String documentId,
    int page,
    @Schema(description = "그 쪽에서 위부터 센 결과 줄") int row) {

  /** Null for a row a person typed in: no sheet shows it. */
  static AuctionSheetPosition of(Current current) {
    return current.entered()
        ? null
        : new AuctionSheetPosition(current.documentId(), current.page(), current.row());
  }
}
