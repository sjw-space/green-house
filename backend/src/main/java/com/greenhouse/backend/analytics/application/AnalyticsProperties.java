package com.greenhouse.backend.analytics.application;

import java.math.BigDecimal;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 분석 설정.
 *
 * @param auctionCommissionRate 경매 수수료 추정에 쓰는 통상 수수료율(0 이상 1 미만).
 */
@ConfigurationProperties(prefix = "app.analytics")
public record AnalyticsProperties(BigDecimal auctionCommissionRate) {

  private static final BigDecimal DEFAULT_AUCTION_COMMISSION_RATE = new BigDecimal("0.07");

  public AnalyticsProperties {
    if (auctionCommissionRate == null) auctionCommissionRate = DEFAULT_AUCTION_COMMISSION_RATE;
    if (auctionCommissionRate.signum() < 0 || auctionCommissionRate.compareTo(BigDecimal.ONE) >= 0)
      throw new IllegalStateException("app.analytics.auction-commission-rate must be in [0, 1).");
  }
}
