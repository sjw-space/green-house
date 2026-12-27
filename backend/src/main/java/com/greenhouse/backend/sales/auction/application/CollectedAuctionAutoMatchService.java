package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CollectedAuctionAutoMatchService {

  private final CollectedAuctionReviewService review;
  private final CollectedAuctionResultRepository collected;

  public record AutoMatchResult(
      int confirmedCount, long remainingCount, int reviewCount, boolean searchLimitReached) {}

  public record AutoMatchPreview(
      int proposedCount,
      long pendingCount,
      long reviewCount,
      boolean searchLimitReached,
      long rulesVersion) {}

  public AutoMatchPreview preview() {
    var plan = review.planAutomaticMatches();
    return new AutoMatchPreview(
        plan.matches().size(),
        collected.countUnconfirmed(),
        plan.reviews().stream().filter(item -> !item.reasons().isEmpty()).count(),
        plan.searchLimitReached(),
        plan.rulesVersion());
  }

  /** Runs the button's auto-match for the person who pressed it, after their preview. */
  public AutoMatchResult autoMatch(String actor, Long rulesVersion) {
    return run(actor, rulesVersion, false);
  }

  /**
   * Runs the auto-match after new fax results arrive, with the current rules and no actor (a system
   * job). Rows it connects or newly sends to review are added to their day's arrival notification.
   */
  public AutoMatchResult autoMatchArrivals() {
    return run(null, null, true);
  }

  private AutoMatchResult run(String actor, Long rulesVersion, boolean notify) {
    var plan = review.planAutomaticMatches();
    if (rulesVersion != null && rulesVersion != plan.rulesVersion())
      throw new ConflictException(
          "AUCTION_MATCHING_RULES_CHANGED", "매칭 규칙이 변경됐습니다. 미리보기를 다시 열어주세요.");
    int needsReview = 0;
    for (var item : plan.reviews()) {
      if (review.recordAutomaticReview(item, plan.rulesVersion(), notify)
          && !item.reasons().isEmpty()) needsReview++;
    }
    int confirmed = 0;
    for (var match : plan.matches()) {
      try {
        if (review.confirmAutomaticMatch(match, actor, notify)) confirmed++;
      } catch (ConflictException e) {
        if (!"COLLECTED_RESULT_CAPACITY_CHANGED".equals(e.getCode())
            && !"COLLECTED_RESULT_CHANGED".equals(e.getCode())) throw e;
        // Each row is in its own transaction. Keep other recommendations eligible for saving.
      }
    }
    return new AutoMatchResult(
        confirmed, collected.countUnconfirmed(), needsReview, plan.searchLimitReached());
  }
}
