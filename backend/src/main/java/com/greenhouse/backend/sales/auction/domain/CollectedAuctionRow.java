package com.greenhouse.backend.sales.auction.domain;

import java.time.LocalDate;
import java.util.List;

public record CollectedAuctionRow(
    LocalDate auctionDate,
    LocalDate shipmentDate,
    String market,
    String marketOriginal,
    String auctionNumber,
    String itemName,
    String grade,
    String memo,
    Long quantity,
    Long unitPrice,
    Long saleAmount,
    List<String> reviewFields,
    List<String> checks) {

  /**
   * Auction date and number identify a result within its auction house. The house is a property of
   * the collected result (from the sender fax number), so sheets without a printed market are still
   * identified.
   */
  public boolean hasBusinessIdentity() {
    return auctionDate != null && auctionNumber != null;
  }

  public boolean hasUsableQuantityAndAmount() {
    if (quantity == null
        || quantity < 1
        || quantity > Integer.MAX_VALUE
        || saleAmount == null
        || saleAmount < 0
        || saleAmount > Integer.MAX_VALUE
        || reviewFields.stream()
            .anyMatch(List.of("quantity", "unitPrice", "saleAmount")::contains)) {
      return false;
    }
    if (saleAmount == 0) return unitPrice == null || unitPrice == 0;
    return unitPrice != null
        && unitPrice > 0
        && unitPrice <= Integer.MAX_VALUE
        && quantity * unitPrice == saleAmount;
  }

  public boolean needsReview() {
    return !hasBusinessIdentity()
        || itemName == null
        || !hasUsableQuantityAndAmount()
        || !reviewFields.isEmpty()
        || !checks.isEmpty();
  }
}
