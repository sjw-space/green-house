package com.greenhouse.backend.sales.auction.domain;

import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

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

  /**
   * Whether a sheet says something else than these values, which a person entered or settled. A
   * cell that could not be read, or was left empty on either side, says nothing.
   *
   * @param printedVariety the variety cell, for sheets that print it apart from the item
   */
  public boolean contradictedBy(CollectedAuctionRow read, String printedVariety) {
    return differs("quantity", quantity, read.quantity(), read)
        || differs("saleAmount", saleAmount, read.saleAmount(), read)
        || differs("unitPrice", unitPrice, read.unitPrice(), read)
        || !samePrintedName(read, printedVariety)
        || !samePrintedGrade(read);
  }

  private static boolean differs(String field, Long own, Long other, CollectedAuctionRow read) {
    return own != null
        && other != null
        && !read.reviewFields().contains(field)
        && !Objects.equals(own, other);
  }

  private boolean samePrintedName(CollectedAuctionRow read, String printedVariety) {
    if (read.reviewFields().contains("itemName")) return true;
    String own = CollectedAuctionNormalization.nameKey(itemName);
    var printed =
        Stream.of(read.itemName(), printedVariety)
            .map(CollectedAuctionNormalization::nameKey)
            .filter(name -> !name.isEmpty())
            .toList();
    // Some sheets print the grade after the variety, as in 품종/숫자.
    return own.isEmpty()
        || printed.isEmpty()
        || printed.stream().anyMatch(name -> name.equals(own) || name.startsWith(own + "/"));
  }

  private boolean samePrintedGrade(CollectedAuctionRow read) {
    String own = CollectedAuctionNormalization.nameKey(grade);
    String other = CollectedAuctionNormalization.nameKey(read.grade());
    if (own.isEmpty() || other.isEmpty() || read.reviewFields().contains("grade")) return true;
    var parsed = AuctionGrade.parse(grade);
    return own.equals(other) || parsed != null && parsed.matches(AuctionGrade.parse(read.grade()));
  }

  public boolean needsReview() {
    return !hasBusinessIdentity()
        || itemName == null
        || !hasUsableQuantityAndAmount()
        || !reviewFields.isEmpty()
        || !checks.isEmpty();
  }
}
