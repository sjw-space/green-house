package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.api.NotificationDraft;
import com.greenhouse.backend.notification.api.NotificationPublisher;
import com.greenhouse.backend.notification.api.NotificationSource;
import com.greenhouse.backend.notification.api.NotificationTarget;
import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewItem;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLine;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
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

  private final NotificationPublisher publisher;
  private final BusinessPartnerQueryApi partners;
  private final Clock clock;

  void resultsArrived(long auctionHouseId, LocalDate auctionDate, int newResults) {
    if (newResults <= 0) return;
    // The name at the time of the first result, so the list needs no partner lookup.
    var house = partners.getIdentities(Set.of(auctionHouseId)).get(auctionHouseId);
    publisher.publish(
        resultDay(auctionHouseId, auctionDate)
            .count("results", newResults)
            .count("matched", 0)
            .count("review", 0)
            .attribute("auctionHouseName", house == null ? null : house.name())
            .build());
  }

  /**
   * What the scheduled auto-match did with results of one auction house and date: rows it connected
   * and rows it newly sent to review. Adds to that day's arrival notification without notifying
   * again.
   */
  void resultsAutoMatched(long auctionHouseId, LocalDate auctionDate, int matched, int review) {
    if (matched <= 0 && review <= 0) return;
    publisher.supplement(
        resultDay(auctionHouseId, auctionDate)
            .count("results", 0)
            .count("matched", matched)
            .count("review", review)
            .build());
  }

  private static NotificationDraft.Builder resultDay(long auctionHouseId, LocalDate auctionDate) {
    String ref = auctionHouseId + ":" + (auctionDate == null ? "none" : auctionDate.toString());
    return NotificationDraft.of(
            AuctionNotificationTypes.RESULT_ARRIVED,
            NotificationSource.systemJob(CollectedAuctionImportJob.METRIC_TASK))
        .target(AuctionNotificationTypes.RESULT_DAY, ref)
        .scope(ref)
        .attribute("auctionHouseId", Long.toString(auctionHouseId))
        .attribute("auctionDate", auctionDate == null ? null : auctionDate.toString());
  }

  /** Points at each inferred failure; the result lines must have their ids. */
  void roundFailuresInferred(List<AuctionResultLine> lines) {
    daily(
        AuctionNotificationTypes.ROUND_FAILURE_INFERRED,
        lines.stream()
            .map(
                line ->
                    new NotificationTarget(
                        AuctionNotificationTypes.INFERRED_FAILURE,
                        line.getAuctionAttempt().getShipmentLot().getId() + ":" + line.getId()))
            .toList());
  }

  /** Points at each opened review item; the items must have their ids. */
  void auctionWindowsExpired(List<AuctionLotReviewItem> items) {
    daily(
        AuctionNotificationTypes.WINDOW_EXPIRED,
        items.stream()
            .map(
                item ->
                    new NotificationTarget(
                        AuctionNotificationTypes.REVIEW_ITEM,
                        item.getLot().getId() + ":" + item.getId()))
            .toList());
  }

  /** One lot per target; repeated runs of a day add up and keep every target. */
  private void daily(NotificationTypeDefinition type, List<NotificationTarget> targets) {
    if (targets.isEmpty()) return;
    var today = TimeConfig.farmToday(clock).toString();
    publisher.publish(
        NotificationDraft.of(
                type, NotificationSource.systemJob(AuctionRoundFailureInferenceJob.METRIC_TASK))
            .scope(today)
            .count("lots", targets.size())
            .attribute("businessDate", today)
            .targets(targets)
            .build());
  }
}
