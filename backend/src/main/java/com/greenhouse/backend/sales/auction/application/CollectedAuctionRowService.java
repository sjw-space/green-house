package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionConnectionService.ConnectionChangePreview;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CollectedAuctionResultDetail;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionRow;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Group;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.LocatedGroup;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Which rows an auction day has: adding one the reading missed, and excluding a wrong one. Rows are
 * never deleted, and a day keeps one row per auction number.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CollectedAuctionRowService {

  private final CollectedAuctionResultRepository collected;
  private final CollectedAuctionReviewService review;
  private final CollectedAuctionConnectionService connections;
  private final Clock clock;

  public record AddCollectedAuctionResult(
      @Positive long auctionHouseId,
      @NotNull LocalDate auctionDate,
      @NotBlank @Size(max = 50) String auctionNumber,
      @NotBlank @Size(max = 150) String itemName,
      @Size(max = 100) String grade,
      @Min(1) int quantity,
      @Schema(description = "유찰은 0") @NotNull @Min(0) Integer unitPrice,
      @NotBlank @Size(max = 500) String reason) {}

  /** The part of a new row that decides what adding it would change. */
  public record PreviewAddedAuctionResult(
      @Positive long auctionHouseId,
      @NotNull LocalDate auctionDate,
      @NotBlank @Size(max = 50) String auctionNumber,
      @Min(1) int quantity,
      @NotNull @Min(0) Integer unitPrice) {}

  public record ExistingAuctionResult(
      long resultId, @Schema(description = "제외한 줄. 추가하는 대신 제외를 취소한다") boolean excluded) {}

  public record AddedAuctionResultPreview(
      long saleAmount,
      long groupTotalBefore,
      long groupTotalAfter,
      @Schema(nullable = true, description = "같은 경매번호의 줄. 있으면 추가할 수 없다")
          ExistingAuctionResult existing) {}

  public record ExcludeCollectedAuctionResult(
      @Schema(
              nullable = true,
              description = "연결된 줄을 제외할 때 화면이 보고 있던 connection.revision. 연결되지 않은 줄에는 보내지 않는다")
          Long linkRevision,
      @NotBlank @Size(max = 500) String reason) {}

  public record CollectedAuctionExclusionPreview(
      long groupTotalBefore,
      long groupTotalAfter,
      @Schema(nullable = true, description = "연결된 줄이면 함께 취소할 연결이 바꾸는 내용. 연결되지 않은 줄은 null")
          ConnectionChangePreview connection) {}

  public AddedAuctionResultPreview previewAddition(PreviewAddedAuctionResult request) {
    var group = group(request.auctionHouseId(), request.auctionDate());
    long amount = saleAmount(request.quantity(), request.unitPrice());
    var existing =
        collected
            .numbered(
                request.auctionHouseId(), request.auctionDate(), number(request.auctionNumber()))
            .map(row -> new ExistingAuctionResult(row.id(), row.excluded()))
            .orElse(null);
    return new AddedAuctionResultPreview(amount, total(group), total(group) + amount, existing);
  }

  /** Adds one row to an auction day that already has results; it waits for matching. */
  @Transactional
  public CollectedAuctionResultDetail add(AddCollectedAuctionResult request, String actor) {
    long house = request.auctionHouseId();
    var date = request.auctionDate();
    var number = number(request.auctionNumber());
    long amount = saleAmount(request.quantity(), request.unitPrice());
    collected.lockDay(house, date);
    group(house, date);
    collected
        .numbered(house, date, number)
        .ifPresent(
            row -> {
              throw new ConflictException(
                  "COLLECTED_RESULT_NUMBER_EXISTS",
                  row.excluded()
                      ? "같은 경매번호의 제외한 줄이 있습니다. 그 줄의 제외를 취소해 주세요."
                      : "같은 경매번호의 줄이 이미 있습니다.");
            });
    var grade = request.grade();
    var row =
        new CollectedAuctionRow(
            date,
            null,
            null,
            null,
            number,
            request.itemName().trim(),
            grade == null || grade.isBlank() ? null : grade.trim(),
            null,
            (long) request.quantity(),
            request.unitPrice().longValue(),
            amount,
            List.of(),
            List.of());
    return review.detail(
        collected.add(house, row, clock.instant(), actor, request.reason().trim()));
  }

  public CollectedAuctionExclusionPreview previewExclusion(long id) {
    var current = collected.get(id);
    if (current.excluded()) throw CollectedAuctionReviewService.stale();
    long before = total(collected.groupOf(id));
    var amount = current.raw().saleAmount();
    return new CollectedAuctionExclusionPreview(
        before,
        before - (amount == null ? 0 : amount),
        current.confirmedObservationId() == null
            ? null
            : connections.preview(current, null, false));
  }

  /** Excludes a row, releasing its link first when it has one. */
  @Transactional
  public CollectedAuctionResultDetail exclude(
      long id, ExcludeCollectedAuctionResult request, String actor) {
    var current = review.lock(id);
    if (current.excluded()) throw CollectedAuctionReviewService.stale();
    var reason = request.reason().trim();
    if (current.confirmedObservationId() != null) {
      CollectedAuctionReviewService.requireLink(current, request.linkRevision());
      connections.release(current, actor, reason, false);
    } else if (request.linkRevision() != null) throw CollectedAuctionReviewService.stale();
    collected.exclude(id, TimeConfig.utcNow(clock), actor, reason);
    return review.detail(id);
  }

  /** Puts an excluded row back as it was; a link it had is not restored. */
  @Transactional
  public CollectedAuctionResultDetail restore(long id, String actor) {
    if (!review.lock(id).excluded()) throw CollectedAuctionReviewService.stale();
    collected.restore(id, TimeConfig.utcNow(clock), actor);
    return review.detail(id);
  }

  private Group group(long auctionHouseId, LocalDate auctionDate) {
    return collected
        .group(auctionDate, auctionHouseId)
        .map(LocatedGroup::group)
        .orElseThrow(() -> new NotFoundException("경매 결과를 찾을 수 없습니다."));
  }

  private static long total(Group group) {
    return group.totalSaleAmount() == null ? 0 : group.totalSaleAmount();
  }

  private static String number(String typed) {
    return typed.replaceAll("\\s+", "");
  }

  private static long saleAmount(int quantity, int unitPrice) {
    long amount = (long) quantity * unitPrice;
    if (amount > Integer.MAX_VALUE) throw new IllegalArgumentException("수량과 단가를 확인해주세요.");
    return amount;
  }
}
