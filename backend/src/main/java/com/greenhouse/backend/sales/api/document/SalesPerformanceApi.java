package com.greenhouse.backend.sales.api.document;

import java.time.LocalDate;
import java.util.List;

/**
 * 완료 전표의 판매 실적 원천 값.
 *
 * <p>직접 판매는 전표 판매일 기준으로 품목 금액에 가격 조정·반품 증감을 더하고 취소하지 않은 반품 수량을 뺀다. 경매 출하는 경매 결과 금액 합계와 낙찰(금액이 있는)
 * 수량을 쓰며, 날짜는 {@link AuctionDateBasis}에 따른다. 금액·수량이 모두 0인 값은 돌려주지 않는다.
 */
public interface SalesPerformanceApi {

  List<Fact> collect(Query query);

  enum AuctionDateBasis {
    /** 전표 출하일. */
    SHIPMENT,
    /** 경매 결과 경매일. 전표 출하일이 기간 밖이어도 경매일이 기간 안이면 포함한다. */
    AUCTION
  }

  record Query(
      LocalDate from,
      LocalDate to,
      AuctionDateBasis auctionDateBasis,
      SalesType salesType,
      Long partnerId,
      Long varietyId,
      String genus) {}

  record Fact(
      Long documentId,
      SalesType salesType,
      LocalDate date,
      Long partnerId,
      Long varietyId,
      String genus,
      SalesSpecGrade spec,
      long amount,
      long quantity) {}
}
