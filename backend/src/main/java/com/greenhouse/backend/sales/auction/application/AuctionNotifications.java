package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.api.NotificationSource;
import com.greenhouse.backend.notification.api.NotificationSubject;
import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Auction facts that need a person's attention. Each method runs in the caller's transaction and
 * picks the scope, so repeated runs of the same day or result sheet gather into one notification.
 */
@Component
@RequiredArgsConstructor
class AuctionNotifications {

  /** Subject: one auction house's results of one auction date, {@code <houseId>:<date|none>}. */
  static final String AUCTION_RESULT_DAY = "AUCTION_RESULT_DAY";

  private final NotificationPublisher publisher;
  private final BusinessPartnerQueryApi partners;
  private final Clock clock;

  void resultsArrived(long auctionHouseId, LocalDate auctionDate, int newResults) {
    if (newResults <= 0) return;
    String ref = auctionHouseId + ":" + (auctionDate == null ? "none" : auctionDate.toString());
    // The name at the time of the first result, so the list needs no partner lookup.
    var house = partners.getIdentities(Set.of(auctionHouseId)).get(auctionHouseId);
    publisher.publish(
        NotificationDraft.of(
                AuctionNotificationTypes.RESULT_ARRIVED,
                NotificationSource.systemJob(CollectedAuctionImportJob.METRIC_TASK))
            .subject(new NotificationSubject(AUCTION_RESULT_DAY, ref))
            .scope(ref)
            .count("results", newResults)
            .attribute("auctionHouseId", Long.toString(auctionHouseId))
            .attribute("auctionDate", auctionDate == null ? null : auctionDate.toString())
            .attribute("auctionHouseName", house == null ? null : house.name())
            .build());
  }

  void roundFailuresInferred(int lots) {
    daily(AuctionNotificationTypes.ROUND_FAILURE_INFERRED, lots);
  }

  void auctionWindowsExpired(int lots) {
    daily(AuctionNotificationTypes.WINDOW_EXPIRED, lots);
  }

  private void daily(NotificationTypeDefinition type, int lots) {
    if (lots <= 0) return;
    var today = TimeConfig.farmToday(clock).toString();
    publisher.publish(
        NotificationDraft.of(
                type, NotificationSource.systemJob(AuctionRoundFailureInferenceJob.METRIC_TASK))
            .scope(today)
            .count("lots", lots)
            .attribute("businessDate", today)
            .build());
  }
}
