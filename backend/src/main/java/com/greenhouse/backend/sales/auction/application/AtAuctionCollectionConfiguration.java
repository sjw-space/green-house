package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.auction.application.port.out.AtOrchidAuctionSource;
import com.greenhouse.backend.sales.auction.application.port.out.AtOrchidAuctionSource.Market;
import com.greenhouse.backend.sales.auction.repository.AuctionHouseAtMarketRepository;
import java.time.Clock;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "sales.auction.at.enabled", havingValue = "true")
@ConditionalOnExpression("!${app.demo.enabled:false}")
class AtAuctionCollectionConfiguration {

  @Bean(defaultCandidate = false)
  ThreadPoolTaskScheduler atAuctionScheduler() {
    var scheduler = new ThreadPoolTaskScheduler();
    scheduler.setThreadNamePrefix("at-auction-");
    return scheduler;
  }

  @Bean
  AtAuctionCollectionJob atAuctionCollectionJob(
      AtOrchidAuctionSource source,
      BusinessPartnerQueryApi partners,
      AtAuctionObservationService observations,
      Clock clock,
      AuctionHouseAtMarketRepository markets,
      ScheduledTaskMetrics metrics) {
    return new AtAuctionCollectionJob(
        source, partners, observations, clock, () -> houses(markets), metrics);
  }

  static Map<Market, Long> houses(AuctionHouseAtMarketRepository markets) {
    var houses = new EnumMap<Market, Long>(Market.class);
    markets.houses().forEach((code, house) -> houses.put(Market.valueOf(code), house));
    return houses;
  }
}
