package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.api.NotificationSource;
import com.greenhouse.backend.notification.api.NotificationSubject;
import com.greenhouse.backend.notification.api.NotificationType;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Auction facts that need a person's attention. Each method runs in the caller's transaction and
 * owns the group key, so repeated runs of the same day or result sheet gather into one
 * notification.
 */
@Component
@RequiredArgsConstructor
class AuctionNotifications {

  /** Subject: one auction house's results of one auction date, {@code <houseId>:<date|none>}. */
  static final String AUCTION_RESULT_DAY = "AUCTION_RESULT_DAY";

  /** Subject: one fax OCR document by its id. */
  static final String FAX_DOCUMENT = "FAX_DOCUMENT";

  private final NotificationPublisher publisher;
  private final BusinessPartnerQueryApi partners;
  private final Clock clock;

  void resultsArrived(long auctionHouseId, LocalDate auctionDate, int newResults) {
    if (newResults <= 0) return;
    String day = auctionDate == null ? "none" : auctionDate.toString();
    String ref = auctionHouseId + ":" + day;
    var attributes = new HashMap<String, String>();
    attributes.put("auctionHouseId", Long.toString(auctionHouseId));
    if (auctionDate != null) attributes.put("auctionDate", auctionDate.toString());
    // The name at the time of the first result, so the list needs no partner lookup.
    var house = partners.getIdentities(Set.of(auctionHouseId)).get(auctionHouseId);
    if (house != null) attributes.put("auctionHouseName", house.name());
    publisher.publish(
        new NotificationDraft(
            NotificationType.AUCTION_RESULT_ARRIVED,
            NotificationSource.systemJob(CollectedAuctionImportJob.METRIC_TASK),
            new NotificationSubject(AUCTION_RESULT_DAY, ref),
            "auction-result-arrived:" + ref,
            Map.of("results", (long) newResults),
            attributes));
  }

  void faxResultHeld(String documentId) {
    publisher.publish(
        new NotificationDraft(
            NotificationType.FAX_RESULT_HELD,
            NotificationSource.systemJob(CollectedAuctionImportJob.METRIC_TASK),
            new NotificationSubject(FAX_DOCUMENT, documentId),
            "fax-result-held:" + documentId,
            Map.of(),
            Map.of("documentId", documentId)));
  }

  void roundFailuresInferred(int lots) {
    daily(NotificationType.AUCTION_ROUND_FAILURE_INFERRED, "auction-round-failure-inferred", lots);
  }

  void auctionWindowsExpired(int lots) {
    daily(NotificationType.AUCTION_WINDOW_EXPIRED, "auction-window-expired", lots);
  }

  private void daily(NotificationType type, String prefix, int lots) {
    if (lots <= 0) return;
    var today = TimeConfig.farmToday(clock).toString();
    publisher.publish(
        new NotificationDraft(
            type,
            NotificationSource.systemJob(AuctionRoundFailureInferenceJob.METRIC_TASK),
            null,
            prefix + ":" + today,
            Map.of("lots", (long) lots),
            Map.of("businessDate", today)));
  }
}
