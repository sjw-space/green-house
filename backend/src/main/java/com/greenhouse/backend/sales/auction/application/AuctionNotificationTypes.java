package com.greenhouse.backend.sales.auction.application;

import static com.greenhouse.backend.notification.api.NotificationSeverity.INFO;
import static com.greenhouse.backend.notification.api.NotificationSeverity.WARNING;
import static com.greenhouse.backend.notification.api.NotificationTypeDefinition.optional;
import static com.greenhouse.backend.notification.api.NotificationTypeDefinition.required;

import com.greenhouse.backend.notification.api.NotificationAudience;
import com.greenhouse.backend.notification.api.NotificationTypeCatalog;
import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Notification types the auction workflow publishes and the targets they point at. The client reads
 * these keys and target refs by name.
 */
@Component
public class AuctionNotificationTypes implements NotificationTypeCatalog {

  /**
   * One auction house's results of one auction date: {@code <houseId>:<date|none>}. Facts: {@code
   * auctionHouseName}, {@code auctionDate}.
   */
  public static final String RESULT_DAY = "AUCTION_RESULT_DAY";

  /**
   * An expiry review item: {@code <lotId>:<reviewItemId>}. Facts: the lot's ({@code
   * auctionHouseName}, {@code shipmentDate}, {@code itemName}, {@code varietyName}, {@code grade},
   * {@code quantity}) and {@code windowEndDate}.
   */
  public static final String REVIEW_ITEM = "AUCTION_REVIEW_ITEM";

  /**
   * A result line recording an inferred failure: {@code <lotId>:<resultLineId>}. Facts: the lot's
   * and {@code auctionDate}, {@code failedQuantity} (as inferred).
   */
  public static final String INFERRED_FAILURE = "AUCTION_INFERRED_FAILURE";

  private static final NotificationAudience ADMIN = NotificationAudience.role("ADMIN");

  /**
   * New fax result rows for one auction house and auction date, with the rows the scheduled
   * auto-match connected ({@code matched}) and sent to review ({@code review}).
   */
  public static final NotificationTypeDefinition RESULT_ARRIVED =
      NotificationTypeDefinition.of("AUCTION_RESULT_ARRIVED", INFO)
          .audience(ADMIN)
          .counts("results", "matched", "review")
          .attributes(
              required("auctionHouseId"), optional("auctionDate"), optional("auctionHouseName"))
          .targets(RESULT_DAY)
          .build();

  /** Lots that received a round failure inference on one business day. */
  public static final NotificationTypeDefinition ROUND_FAILURE_INFERRED =
      NotificationTypeDefinition.of("AUCTION_ROUND_FAILURE_INFERRED", WARNING)
          .audience(ADMIN)
          .counts("lots")
          .attributes(required("businessDate"))
          .targets(INFERRED_FAILURE)
          .build();

  /** Lots whose auction window ended with a remainder on one business day. */
  public static final NotificationTypeDefinition WINDOW_EXPIRED =
      NotificationTypeDefinition.of("AUCTION_WINDOW_EXPIRED", WARNING)
          .audience(ADMIN)
          .counts("lots")
          .attributes(required("businessDate"))
          .targets(REVIEW_ITEM)
          .build();

  @Override
  public List<NotificationTypeDefinition> types() {
    return List.of(RESULT_ARRIVED, ROUND_FAILURE_INFERRED, WINDOW_EXPIRED);
  }
}
