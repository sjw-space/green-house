package com.greenhouse.backend.sales.auction.domain.matching;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.TreeSet;

/**
 * The auction days of one auction house and the window in which a shipped lot can appear in them.
 * The window starts the day after shipment and covers the first {@code maxRounds} auction days, up
 * to {@link AuctionLotMatcher#MAX_SHIPMENT_AGE_DAYS} days after shipment, whichever ends first.
 *
 * <p>Result matching, failure inference and window expiry use this one definition (ADR-005 3.6).
 * The shipment date stays the start: later decisions never extend the window.
 */
public final class AuctionRoundWindow {

  private final List<LocalDate> days;

  private AuctionRoundWindow(List<LocalDate> days) {
    this.days = days;
  }

  /** Auction days from any source; duplicates and order do not matter. */
  public static AuctionRoundWindow of(Collection<LocalDate> auctionDays) {
    return new AuctionRoundWindow(List.copyOf(new TreeSet<>(auctionDays)));
  }

  /**
   * Merges result-sheet days and confirmed aT days by date. A day present in either source counts
   * once.
   */
  public static AuctionRoundWindow merged(
      Collection<LocalDate> resultDays, Collection<LocalDate> confirmedDays) {
    var all = new ArrayList<LocalDate>(resultDays.size() + confirmedDays.size());
    all.addAll(resultDays);
    all.addAll(confirmedDays);
    return of(all);
  }

  public List<LocalDate> days() {
    return days;
  }

  public boolean isAuctionDay(LocalDate date) {
    return Collections.binarySearch(days, date) >= 0;
  }

  /** 1-based round of {@code auctionDate} for a lot shipped on {@code shipmentDate}; -1 if none. */
  public int round(LocalDate shipmentDate, LocalDate auctionDate) {
    int index = Collections.binarySearch(days, auctionDate);
    if (index < 0 || !auctionDate.isAfter(shipmentDate)) return -1;
    return index - firstIndexAfter(shipmentDate) + 1;
  }

  /** Last day of the window. It is an auction day unless the age limit ends the window first. */
  public LocalDate windowEnd(LocalDate shipmentDate, int maxRounds) {
    if (maxRounds < 1) throw new IllegalArgumentException("maxRounds must be positive");
    var limit = shipmentDate.plusDays(AuctionLotMatcher.MAX_SHIPMENT_AGE_DAYS);
    int last = firstIndexAfter(shipmentDate) + maxRounds - 1;
    if (last >= days.size()) return limit;
    var day = days.get(last);
    return day.isAfter(limit) ? limit : day;
  }

  /** Whether a result held on {@code auctionDate} can belong to a lot shipped on the given day. */
  public boolean contains(LocalDate shipmentDate, LocalDate auctionDate, int maxRounds) {
    return isAuctionDay(auctionDate)
        && auctionDate.isAfter(shipmentDate)
        && !auctionDate.isAfter(windowEnd(shipmentDate, maxRounds));
  }

  /**
   * The earliest shipment date whose window still contains {@code auctionDate}. Lots shipped on or
   * after it and before the auction day can appear in that day's results.
   */
  public LocalDate earliestShipment(LocalDate auctionDate, int maxRounds) {
    var from = auctionDate.minusDays(AuctionLotMatcher.MAX_SHIPMENT_AGE_DAYS);
    var rounds = new TreeSet<>(new TreeSet<>(days).subSet(from, true, auctionDate, true));
    // A lot shipped on a dropped round's day first reaches the next round.
    while (rounds.size() > maxRounds) from = rounds.pollFirst();
    return from;
  }

  private int firstIndexAfter(LocalDate shipmentDate) {
    int index = Collections.binarySearch(days, shipmentDate);
    return index >= 0 ? index + 1 : -index - 1;
  }
}
