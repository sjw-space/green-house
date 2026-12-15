package com.greenhouse.backend.sales.auction.web.dto;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewItem;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewType;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** An open review of a lot. Closed items stay in the database as the record of the review. */
public record AuctionLotReviewResponse(
    Long id,
    AuctionLotReviewType reviewType,
    @Schema(nullable = true, description = "검토 대상 결과 행. 출하 품목 전체 검토는 null") Long resultLineId,
    String reason,
    LocalDateTime openedAt,
    @Schema(nullable = true, description = "경매 기간 만료 검토의 기간 종료일") LocalDate windowEndDate) {

  public static AuctionLotReviewResponse from(AuctionLotReviewItem item) {
    return new AuctionLotReviewResponse(
        item.getId(),
        item.getReviewType(),
        item.getResultLine() == null ? null : item.getResultLine().getId(),
        item.getReason(),
        TimeConfig.toFarmTime(item.getOpenedAt()),
        item.getWindowEndDate());
  }
}
