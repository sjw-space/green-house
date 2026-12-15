package com.greenhouse.backend.analytics.domain;

/** 경매 매출 금액 기준. 정산·입금 대신 낙찰금에서 통상 수수료율을 뺀 추정 금액을 고를 수 있다. */
public enum AuctionAmountBasis {
  /** 경매 결과 낙찰금 합계. */
  GROSS,
  /** 낙찰금에서 설정된 경매 수수료율을 뺀 추정 금액. */
  NET_OF_COMMISSION
}
