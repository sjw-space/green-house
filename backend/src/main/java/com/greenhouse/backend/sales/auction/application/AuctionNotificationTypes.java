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

/** Notification types the auction workflow publishes. The client reads these keys by name. */
@Component
public class AuctionNotificationTypes implements NotificationTypeCatalog {

  private static final NotificationAudience ADMIN = NotificationAudience.role("ADMIN");

  /** New fax result rows for one auction house and auction date. */
  public static final NotificationTypeDefinition RESULT_ARRIVED =
      NotificationTypeDefinition.of("AUCTION_RESULT_ARRIVED", INFO)
          .audience(ADMIN)
          .counts("results")
          .attributes(
              required("auctionHouseId"), optional("auctionDate"), optional("auctionHouseName"))
          .build();

  /** Lots that received a round failure inference on one business day. */
  public static final NotificationTypeDefinition ROUND_FAILURE_INFERRED =
      NotificationTypeDefinition.of("AUCTION_ROUND_FAILURE_INFERRED", WARNING)
          .audience(ADMIN)
          .counts("lots")
          .attributes(required("businessDate"))
          .build();

  /** Lots whose auction window ended with a remainder on one business day. */
  public static final NotificationTypeDefinition WINDOW_EXPIRED =
      NotificationTypeDefinition.of("AUCTION_WINDOW_EXPIRED", WARNING)
          .audience(ADMIN)
          .counts("lots")
          .attributes(required("businessDate"))
          .build();

  @Override
  public List<NotificationTypeDefinition> types() {
    return List.of(RESULT_ARRIVED, ROUND_FAILURE_INFERRED, WINDOW_EXPIRED);
  }
}
