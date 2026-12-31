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

  /**
   * 완료 경매 출하 전표의 출하 품목과 경매 회차. 기간은 {@link AuctionDateBasis}와 관계없이 전표 출하일로 고르고, 경매 결과가 아직 없는 품목도
   * 돌려준다. {@code salesType}이 {@code DIRECT}이면 비어 있다.
   */
  List<AuctionLot> collectAuctionLots(Query query);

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

  /** 출하 품목 하나. {@code rounds}는 취소한 유찰 추정을 뺀 회차의 경매 순서다. */
  record AuctionLot(
      Long lotId,
      LocalDate shipmentDate,
      Long partnerId,
      Long varietyId,
      SalesSpecGrade spec,
      List<AuctionRound> rounds) {
    public AuctionLot {
      rounds = List.copyOf(rounds);
    }
  }

  /** 한 회차에 팔린 수량과 낙찰금. */
  record AuctionRound(
      LocalDate auctionDate, AuctionRoundOutcome outcome, long soldQuantity, long amount) {}

  enum AuctionRoundOutcome {
    /** 남은 수량이 이 회차에 모두 팔렸다. */
    SOLD_OUT,
    /** 일부만 팔리고 수량이 남았다. */
    PARTIALLY_SOLD,
    /** 하나도 팔리지 않았다(유찰). */
    FAILED,
    /** 결과를 알 수 없어 유찰로 추정했고 아직 확인하지 않았다. */
    FAILURE_UNCONFIRMED
  }
}
