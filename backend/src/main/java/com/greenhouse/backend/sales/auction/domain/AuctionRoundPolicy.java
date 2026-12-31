package com.greenhouse.backend.sales.auction.domain;

import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRound;
import com.greenhouse.backend.sales.api.document.SalesPerformanceApi.AuctionRoundOutcome;
import java.util.ArrayList;
import java.util.List;

/**
 * Reads the attempts of a lot as auction rounds.
 *
 * <p>The outcome comes from quantities, not from {@link AuctionAttemptStatus}: a result sheet that
 * lists only sales leaves an attempt SOLD although a remainder went to the next round.
 */
public final class AuctionRoundPolicy {
  private AuctionRoundPolicy() {}

  /** Rounds in the order the lot detail numbers them; cancelled inferences are not rounds. */
  public static List<AuctionRound> rounds(int shippedQuantity, List<AuctionAttempt> attempts) {
    var rounds = new ArrayList<AuctionRound>();
    long remaining = shippedQuantity;
    for (var attempt :
        attempts.stream()
            .filter(attempt -> !attempt.isCancelledInference())
            .sorted(AuctionAttempt.CHRONOLOGICAL_ORDER)
            .toList()) {
      long sold = 0;
      long amount = 0;
      for (var line : attempt.getResultLines()) {
        amount += line.getAmount();
        if (line.getAmount() > 0) sold += line.getQuantity();
      }
      remaining -= sold;
      rounds.add(
          new AuctionRound(
              attempt.getAuctionDate(), outcome(attempt, sold, remaining), sold, amount));
    }
    return List.copyOf(rounds);
  }

  private static AuctionRoundOutcome outcome(AuctionAttempt attempt, long sold, long remaining) {
    if (attempt.isInferenceOnly()) return AuctionRoundOutcome.FAILURE_UNCONFIRMED;
    if (sold == 0) return AuctionRoundOutcome.FAILED;
    return remaining > 0 ? AuctionRoundOutcome.PARTIALLY_SOLD : AuctionRoundOutcome.SOLD_OUT;
  }
}
