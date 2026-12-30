package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionConnectionService.CollectedAuctionConnection;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionConnectionService.ConnectionChangePreview;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionConnectionService.RelinkIssue;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionMatchingService.AppliedMemoSource;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionMatchingService.Recommendation;
import com.greenhouse.backend.sales.auction.domain.AuctionGrade;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLine;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionNormalization;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionNormalization.Comparison;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionRow;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionLotMatcher;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionLotMatcher.Reason;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules;
import com.greenhouse.backend.sales.auction.domain.matching.AutomaticReviewReason;
import com.greenhouse.backend.sales.auction.repository.AuctionAttemptRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionResultLineRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Allocation;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Current;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.RowChange;
import com.greenhouse.backend.sales.document.api.AuctionDocumentAmountApi;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CollectedAuctionReviewService {

  private static final int CANDIDATE_LIMIT = 200;
  private final CollectedAuctionResultRepository collected;
  private final AuctionShipmentLotRepository lots;
  private final AuctionResultLineRepository lines;
  private final AuctionDocumentAmountApi documents;
  private final AuctionAttemptRepository attempts;
  private final Clock clock;
  private final CollectedAuctionMatchingService matching;
  private final AuctionMatchingRulesService rules;
  private final AuctionNotifications notifications;
  private final CollectedAuctionConnectionService connections;

  public record CollectedAuctionCandidate(
      long lotId,
      LocalDate shipmentDate,
      String varietyName,
      String grade,
      int availableQuantity,
      boolean gradeMatches,
      Integer auctionRound,
      Integer evidenceRank,
      String normalizedGrade) {}

  public record CollectedAuctionAllocation(@Positive long lotId, @Min(1) int quantity) {}

  public record ConfirmCollectedAuctionResult(
      @Positive long observationId,
      Long correctionId,
      @NotEmpty @Size(max = 50) List<@NotNull @Valid CollectedAuctionAllocation> allocations) {}

  public static final int WORKSPACE_BATCH_LIMIT = 50;

  public record MatchingResultSelection(
      @Positive long resultId, @Positive long observationId, Long correctionId) {}

  public record ConfirmMatchingWorkspace(
      @Positive long lotId,
      @NotEmpty @Size(max = WORKSPACE_BATCH_LIMIT)
          List<@NotNull @Valid MatchingResultSelection> results) {}

  public record MatchingWorkspaceConfirmation(int confirmedCount) {}

  public record MatchingSelectionIssue(
      Long resultId,
      String auctionNumber,
      MatchingSelectionReason reason,
      List<String> readingChecks) {}

  public record MatchingSelectionCheck(
      boolean confirmable,
      long quantity,
      int availableQuantity,
      List<MatchingSelectionIssue> issues) {}

  public record CorrectCollectedAuctionResult(
      @Positive long observationId,
      @NotBlank @Size(max = 500) String reason,
      LocalDate shipmentDate,
      @NotBlank @Size(max = 150) String itemName,
      @Size(max = 100) String grade,
      @Size(max = 1000) String memo,
      @Min(1) int quantity,
      @Min(0) Integer unitPrice,
      @Min(0) int saleAmount,
      @Schema(
              nullable = true,
              description = "연결된 줄을 고칠 때 화면이 보고 있던 connection.revision. 연결되지 않은 줄에는 보내지 않는다")
          Long linkRevision,
      @Schema(
              nullable = true,
              description = "연결된 줄을 고친 뒤 같은 출하 품목에 다시 연결한다. 연결할 수 없으면 전체를 저장하지 않는다")
          Boolean relink) {}

  /** The values of a correction before a reason is written, to see what saving would change. */
  public record PreviewCollectedAuctionCorrection(
      @Positive long observationId,
      @NotNull Long linkRevision,
      LocalDate shipmentDate,
      @NotBlank @Size(max = 150) String itemName,
      @Size(max = 100) String grade,
      @Size(max = 1000) String memo,
      @Min(1) int quantity,
      @Min(0) Integer unitPrice,
      @Min(0) int saleAmount,
      boolean relink) {}

  public record UnlinkCollectedAuctionResult(
      @Schema(description = "화면이 보고 있던 connection.revision") @NotNull Long linkRevision,
      @NotBlank @Size(max = 500) String reason) {}

  public record CollectedRowChange(
      LocalDateTime changedAt, @Schema(nullable = true) String changedBy, String reason) {}

  public record AutoMatchExclusion(
      LocalDateTime unlinkedAt, @Schema(nullable = true) String unlinkedBy, String reason) {}

  public record CollectedAuctionResultDetail(
      long id,
      long observationId,
      Long correctionId,
      String correctionReason,
      CollectedAuctionRow source,
      CollectedAuctionRow values,
      Comparison comparison,
      String status,
      List<CollectedAuctionCandidate> candidates,
      List<CollectedAuctionAllocation> suggested,
      List<CollectedAuctionAllocation> allocations,
      boolean confirmable,
      boolean correctable,
      Reason matchingReason,
      Long historicalLotId,
      AppliedMemoSource appliedMemoSource,
      Long matchingRulesVersion,
      List<AutomaticReviewReason> automaticReviewReasons,
      @Schema(description = "출하 품목과의 현재 연결. 연결되지 않은 줄은 null") CollectedAuctionConnection connection,
      @Schema(description = "연결을 취소해 자동 매칭에서 빠진 줄의 마지막 취소 기록")
          AutoMatchExclusion autoMatchExclusion,
      @Schema(nullable = true, description = "직접 추가한 줄의 추가 기록") CollectedRowChange addition,
      @Schema(nullable = true, description = "제외한 줄의 제외 기록. 있으면 되돌릴 수 있다")
          CollectedRowChange exclusion,
      @Schema(description = "제외 대상인지. 연결된 줄은 연결 취소가 막히면 함께 막힌다") boolean excludable) {}

  public CollectedAuctionResultDetail detail(long id) {
    return detail(collected.get(id));
  }

  private CollectedAuctionResultDetail detail(Current result) {
    var correction = collected.latestCorrection(result.observationId());
    var values = correction == null ? result.raw() : correction.values();
    var configuration = rules.current();
    boolean varietySuffix = configuration.readsVarietySuffix(result.auctionHouseId());
    var comparison = CollectedAuctionNormalization.compare(values, values.memo(), varietySuffix);
    var allocations =
        collected.allocations(result.id()).stream()
            .map(
                allocation ->
                    new CollectedAuctionAllocation(allocation.lotId(), allocation.quantity()))
            .toList();
    var market = result.auctionHouseId();
    boolean identified = identified(result, values);
    boolean correctable =
        identified && result.confirmedObservationId() == null && !result.excluded();
    boolean v4 = correctable && configuration.supports(market);
    var ranked =
        v4 ? matching.recommend(result, correction == null ? null : correction.id(), market) : null;
    var reviewReasons =
        ranked == null || ranked.automaticReviewReasons().isEmpty()
            ? result.automaticReviewReasons()
            : ranked.automaticReviewReasons();
    List<CollectedAuctionCandidate> matches;
    List<CollectedAuctionAllocation> suggested = List.of();
    if (ranked != null && ranked.reason() != Reason.SEARCH_LIMIT) {
      matches = candidates(ranked);
      suggested = suggested(ranked);
      comparison = comparison(values, ranked, varietySuffix);
    } else if (correctable) {
      if (correction == null) {
        var originals =
            collected.documentRows(
                List.of(result.observationId()),
                CollectedAuctionMatchingService.DOCUMENT_CONTEXT_LIMIT + 1);
        if (originals.size() <= CollectedAuctionMatchingService.DOCUMENT_CONTEXT_LIMIT) {
          var context = AuctionDocumentContext.read(originals);
          var memo =
              context
                  .inheritedMemos(configuration.inheritsMemo(market))
                  .get(result.observationId());
          comparison =
              CollectedAuctionNormalization.compare(
                  values,
                  memo == null ? values.memo() : memo.value(),
                  context.correctedNames().getOrDefault(result.observationId(), values.itemName()),
                  varietySuffix);
        }
      }
      matches = findCandidates(values, market, comparison, configuration);
    } else {
      matches = List.of();
    }
    boolean confirmable =
        correctable
            && values.hasUsableQuantityAndAmount()
            && !comparison.conflictingGrade()
            && (comparison.name() != null || !matches.isEmpty())
            && (ranked == null || ranked.reason() != Reason.REVIEW_REQUIRED)
            && (correction != null || result.status().equals("MATCH_PENDING"));
    if (!v4
        && confirmable
        && matches.size() == 1
        && matches.getFirst().availableQuantity() >= values.quantity()) {
      suggested =
          List.of(
              new CollectedAuctionAllocation(
                  matches.getFirst().lotId(), values.quantity().intValue()));
    }
    return new CollectedAuctionResultDetail(
        result.id(),
        result.observationId(),
        correction == null ? null : correction.id(),
        correction == null ? null : correction.reason(),
        result.raw(),
        values,
        comparison,
        reviewReasons.isEmpty() ? result.status() : "REVIEW_REQUIRED",
        matches,
        confirmable ? suggested : List.of(),
        allocations,
        confirmable && !matches.isEmpty(),
        correctable,
        ranked == null ? null : ranked.reason(),
        ranked == null ? null : ranked.historicalLotId(),
        ranked == null ? null : ranked.memoSource(),
        ranked == null ? null : ranked.rulesVersion(),
        reviewReasons,
        result.confirmedObservationId() == null ? null : connections.describe(result, identified),
        result.autoMatchExcluded()
            ? collected
                .latestUnlink(result.id())
                .map(
                    unlink ->
                        new AutoMatchExclusion(
                            TimeConfig.toFarmTime(unlink.at()), unlink.actor(), unlink.reason()))
                .orElse(null)
            : null,
        result.added() ? rowChange(collected.addition(result.id())) : null,
        result.excluded() ? rowChange(collected.openExclusion(result.id())) : null,
        !result.excluded());
  }

  private static CollectedRowChange rowChange(Optional<RowChange> change) {
    return change
        .map(
            saved ->
                new CollectedRowChange(
                    TimeConfig.toFarmTime(saved.at()), saved.actor(), saved.reason()))
        .orElse(null);
  }

  private static boolean identified(Current result, CollectedAuctionRow values) {
    return result.auctionHouseId() != null
        && values.hasBusinessIdentity()
        && !result.identityChanged();
  }

  /** Releases the whole link of one result; the row waits for a person to link it again. */
  @Transactional
  public CollectedAuctionResultDetail unlink(
      long id, UnlinkCollectedAuctionResult request, String actor) {
    var current = lock(id);
    requireLink(current, request.linkRevision());
    connections.release(current, actor, request.reason().trim(), false);
    return detail(collected.get(id));
  }

  public ConnectionChangePreview previewUnlink(long id) {
    var current = collected.get(id);
    if (current.confirmedObservationId() == null) throw stale();
    return connections.preview(current, null, false);
  }

  public ConnectionChangePreview previewCorrection(
      long id, PreviewCollectedAuctionCorrection request) {
    var current = collected.get(id);
    requireLink(current, request.linkRevision());
    if (request.observationId() != current.observationId()) throw stale();
    var corrected =
        corrected(
            current.raw(),
            request.shipmentDate(),
            request.itemName(),
            request.grade(),
            request.memo(),
            request.quantity(),
            request.unitPrice(),
            request.saleAmount());
    return connections.preview(
        current,
        request.relink() ? corrected : null,
        rules.current().readsVarietySuffix(current.auctionHouseId()));
  }

  static void requireLink(Current current, Long linkRevision) {
    if (current.confirmedObservationId() == null
        || linkRevision == null
        || linkRevision != current.linkRevision()) throw stale();
  }

  /**
   * Saves corrected values. A linked row is released first and, with {@code relink}, linked to the
   * same lots with the corrected values; if they do not fit, nothing is saved.
   */
  @Transactional
  public CollectedAuctionResultDetail correct(
      long id, CorrectCollectedAuctionResult request, String actor) {
    var current = lock(id);
    if (current.excluded() || request.observationId() != current.observationId()) throw stale();
    boolean linked = current.confirmedObservationId() != null;
    if (linked) requireLink(current, request.linkRevision());
    else if (request.linkRevision() != null) throw stale();
    if (!identified(current, current.raw())) throw stale();
    var corrected =
        corrected(
            current.raw(),
            request.shipmentDate(),
            request.itemName(),
            request.grade(),
            request.memo(),
            request.quantity(),
            request.unitPrice(),
            request.saleAmount());
    var reason = request.reason().trim();
    var released =
        linked ? connections.release(current, actor, reason, true) : List.<Allocation>of();
    collected.correct(current, TimeConfig.utcNow(clock), actor, reason, corrected);
    if (linked && Boolean.TRUE.equals(request.relink())) relink(id, corrected, released, actor);
    return detail(collected.get(id));
  }

  private void relink(
      long id, CollectedAuctionRow corrected, List<Allocation> released, String actor) {
    var current = collected.get(id);
    boolean varietySuffix = rules.current().readsVarietySuffix(current.auctionHouseId());
    var allocations = connections.requireRelink(corrected, released, varietySuffix);
    var confirmation =
        new ConfirmationSnapshot(
            corrected,
            CollectedAuctionNormalization.compare(corrected, corrected.memo(), varietySuffix),
            null,
            null,
            null,
            List.of(),
            allocations,
            false,
            List.of());
    try {
      saveConfirmations(
          List.of(new PendingConfirmation(current, confirmation)),
          current.auctionHouseId(),
          actor,
          true);
    } catch (ConflictException exceeded) {
      if (!"COLLECTED_RESULT_CAPACITY_CHANGED".equals(exceeded.getCode())) throw exceeded;
      throw RelinkIssue.QUANTITY_EXCEEDED.toException();
    }
  }

  private static CollectedAuctionRow corrected(
      CollectedAuctionRow row,
      LocalDate shipmentDate,
      String itemName,
      String grade,
      String memo,
      int quantity,
      Integer unitPrice,
      int saleAmount) {
    var corrected =
        new CollectedAuctionRow(
            row.auctionDate(),
            shipmentDate,
            row.market(),
            row.marketOriginal(),
            row.auctionNumber(),
            itemName.trim(),
            clean(grade),
            clean(memo),
            (long) quantity,
            unitPrice == null ? null : unitPrice.longValue(),
            (long) saleAmount,
            List.of(),
            List.of());
    if (!corrected.hasUsableQuantityAndAmount()
        || (corrected.shipmentDate() != null
            && corrected.shipmentDate().isAfter(corrected.auctionDate())))
      throw new IllegalArgumentException("수량·단가·판매금액 또는 출하일을 확인해주세요.");
    return corrected;
  }

  @Transactional
  public CollectedAuctionResultDetail confirm(
      long id, ConfirmCollectedAuctionResult request, String actor) {
    var current = lock(id);
    var detail = detail(current);
    if (detail.observationId() != request.observationId()
        || !Objects.equals(detail.correctionId(), request.correctionId())) throw stale();
    var allocations =
        request.allocations().stream()
            .sorted(Comparator.comparingLong(CollectedAuctionAllocation::lotId))
            .toList();
    if (current.confirmedObservationId() != null) {
      if (current.confirmedObservationId().equals(request.observationId())
          && detail.allocations().equals(allocations)) return detail;
      throw stale();
    }
    if (!detail.confirmable()) throw stale();
    var values = detail.values();
    var candidateIds =
        detail.candidates().stream()
            .map(CollectedAuctionCandidate::lotId)
            .collect(Collectors.toSet());
    var lotIds = allocations.stream().map(CollectedAuctionAllocation::lotId).distinct().toList();
    if (lotIds.size() != allocations.size()
        || !candidateIds.containsAll(lotIds)
        || allocations.stream().mapToLong(CollectedAuctionAllocation::quantity).sum()
            != values.quantity()) throw new IllegalArgumentException("출하 품목과 배분 수량 합계를 확인해 주세요.");

    var chosen =
        detail.candidates().stream()
            .filter(candidate -> lotIds.contains(candidate.lotId()))
            .toList();
    saveConfirmation(
        current,
        current.auctionHouseId(),
        new ConfirmationSnapshot(
            values,
            detail.comparison(),
            detail.suggested().equals(allocations) ? detail.matchingReason() : null,
            detail.appliedMemoSource(),
            detail.matchingRulesVersion(),
            chosen,
            allocations,
            false,
            detail.automaticReviewReasons()),
        actor);
    return detail(collected.get(id));
  }

  @Transactional
  public MatchingWorkspaceConfirmation confirmWorkspace(
      long referenceLotId, ConfirmMatchingWorkspace request, String actor) {
    var reference =
        lots.findWithDetailsById(referenceLotId).orElseThrow(CollectedAuctionReviewService::stale);
    return confirmWorkspace(
        request,
        actor,
        reference.getShipment().getAuctionHouseId(),
        reference.getShipment().getShipmentDate());
  }

  @Transactional
  public MatchingWorkspaceConfirmation confirmWorkspace(
      ConfirmMatchingWorkspace request, String actor) {
    return confirmWorkspace(request, actor, null, null);
  }

  private MatchingWorkspaceConfirmation confirmWorkspace(
      ConfirmMatchingWorkspace request,
      String actor,
      Long referencePartnerId,
      LocalDate referenceDate) {
    var target =
        lots.findWithDetailsById(request.lotId()).orElseThrow(CollectedAuctionReviewService::stale);
    var partnerId = target.getShipment().getAuctionHouseId();
    var shipmentDate = target.getShipment().getShipmentDate();
    if (referenceDate != null
        && (!partnerId.equals(referencePartnerId)
            || shipmentDate.isBefore(referenceDate.minusMonths(1))
            || shipmentDate.isAfter(referenceDate.plusMonths(1)))) throw stale();

    boolean varietySuffix = rules.current().readsVarietySuffix(partnerId);
    var selections =
        request.results().stream()
            .sorted(Comparator.comparingLong(MatchingResultSelection::resultId))
            .toList();
    if (selections.stream().map(MatchingResultSelection::resultId).distinct().count()
        != selections.size()) throw new IllegalArgumentException("같은 경매 결과는 한 번만 선택할 수 있습니다.");
    var pending = new ArrayList<PendingConfirmation>();
    for (var selection : selections) {
      var current = lock(selection.resultId());
      var correction = collected.latestCorrection(current.observationId());
      var correctionId = correction == null ? null : correction.id();
      if (current.observationId() != selection.observationId()
          || !Objects.equals(correctionId, selection.correctionId())) throw stale();
      var values = correction == null ? current.raw() : correction.values();
      if (current.confirmedObservationId() != null) {
        var saved = collected.allocations(current.id());
        if (current.confirmedObservationId().equals(selection.observationId())
            && saved.size() == 1
            && saved.getFirst().lotId() == request.lotId()) continue;
        throw stale();
      }
      var issues =
          AuctionMatchingSelectionPolicy.resultIssues(
              current, values, correctionId, partnerId, shipmentDate, varietySuffix);
      if (issues.stream().anyMatch(AuctionMatchingSelectionPolicy.STALE::contains)) throw stale();
      var auctionDate = values.auctionDate();
      if ((referenceDate != null
              && (auctionDate.isBefore(referenceDate)
                  || auctionDate.isAfter(referenceDate.plusMonths(1))))
          || issues.stream().anyMatch(AuctionMatchingSelectionPolicy.OUTSIDE_WINDOW::contains))
        throw new ConflictException(
            "COLLECTED_RESULT_OUTSIDE_MATCHING_WINDOW", "선택한 경매 결과의 날짜와 출하 품목의 출하일을 확인해 주세요.");
      var allocation = new CollectedAuctionAllocation(target.getId(), values.quantity().intValue());
      pending.add(
          new PendingConfirmation(
              current,
              new ConfirmationSnapshot(
                  values,
                  CollectedAuctionNormalization.compare(values, values.memo(), varietySuffix),
                  null,
                  null,
                  null,
                  List.of(),
                  List.of(allocation),
                  false,
                  current.automaticReviewReasons())));
    }
    pending.sort(Comparator.comparing(p -> p.confirmation().values().auctionDate()));
    if (!pending.isEmpty()) saveConfirmations(pending, partnerId, actor, false);
    return new MatchingWorkspaceConfirmation(selections.size());
  }

  /** 대사 화면에서 확정 전에 선택 조합을 검사한다. 확정 요청은 같은 정책으로 다시 검증한다. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public MatchingSelectionCheck checkWorkspace(long lotId, List<Long> resultIds) {
    if (resultIds.isEmpty() || resultIds.size() > WORKSPACE_BATCH_LIMIT)
      throw new IllegalArgumentException("경매 결과를 1건 이상 50건 이하로 선택해 주세요.");
    if (resultIds.stream().distinct().count() != resultIds.size())
      throw new IllegalArgumentException("같은 경매 결과는 한 번만 선택할 수 있습니다.");
    var lot =
        lots.findWithDetailsById(lotId)
            .orElseThrow(() -> new NotFoundException("출하 품목을 찾을 수 없습니다."));
    var shipment = lot.getShipment();
    boolean hasSlip =
        documents
            .findDocumentIdsByShipmentIds(List.of(shipment.getId()))
            .containsKey(shipment.getId());
    var issues = new ArrayList<MatchingSelectionIssue>();
    if (!AuctionMatchingSelectionPolicy.lotSelectable(lot, hasSlip))
      issues.add(
          new MatchingSelectionIssue(
              null, null, MatchingSelectionReason.LOT_NOT_SELECTABLE, List.of()));
    var rows =
        collected.workspaceRowsByIds(resultIds).stream()
            .collect(Collectors.toMap(row -> row.current().id(), row -> row));
    boolean varietySuffix = rules.current().readsVarietySuffix(shipment.getAuctionHouseId());
    long quantity = 0;
    for (var resultId : resultIds) {
      var row = rows.get(resultId);
      if (row == null) throw new NotFoundException("수집 경매 결과를 찾을 수 없습니다.");
      var values = row.values();
      quantity += values.quantity() == null ? 0 : values.quantity();
      for (var reason :
          AuctionMatchingSelectionPolicy.resultIssues(
              row.current(),
              values,
              row.correctionId(),
              shipment.getAuctionHouseId(),
              shipment.getShipmentDate(),
              varietySuffix))
        issues.add(
            new MatchingSelectionIssue(
                resultId,
                values.auctionNumber(),
                reason,
                reason == MatchingSelectionReason.RESULT_READING_REVIEW
                    ? readingChecks(values)
                    : List.of()));
    }
    int available = lot.getWaitingQuantity();
    if (quantity > available)
      issues.add(
          new MatchingSelectionIssue(
              null, null, MatchingSelectionReason.QUANTITY_EXCEEDED, List.of()));
    return new MatchingSelectionCheck(issues.isEmpty(), quantity, available, List.copyOf(issues));
  }

  private static List<String> readingChecks(CollectedAuctionRow values) {
    var checks = new LinkedHashSet<String>(values.reviewFields());
    checks.addAll(values.checks());
    return List.copyOf(checks);
  }

  record AutomaticMatchPlan(
      List<AutomaticMatch> matches,
      List<AutomaticReview> reviews,
      boolean searchLimitReached,
      long rulesVersion) {}

  record AutomaticMatch(
      Current source, Long correctionId, long marketId, ConfirmationSnapshot confirmation) {}

  record AutomaticReview(Current source, Long correctionId, List<AutomaticReviewReason> reasons) {}

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  AutomaticMatchPlan planAutomaticMatches() {
    var matches = new ArrayList<AutomaticMatch>();
    var reviews = new ArrayList<AutomaticReview>();
    boolean searchLimitReached = false;
    var configuration = rules.current();
    for (var house : configuration.houseRules()) {
      long market = house.auctionHouseId();
      boolean varietySuffix = house.readsVarietySuffix();
      var snapshot = matching.snapshot(market, configuration);
      if (snapshot == null) {
        searchLimitReached = true;
        continue;
      }
      for (var row : snapshot.rows()) {
        // A person released this row; it still competes for lots but only a person links it again.
        if (row.current().autoMatchExcluded()) continue;
        var ranked = matching.recommendation(snapshot, row);
        var correction = row.correction();
        Long correctionId = correction == null ? null : correction.id();
        var reasons = ranked.automaticReviewReasons();
        if (!reasons.isEmpty()) {
          reviews.add(new AutomaticReview(row.current(), correctionId, reasons));
          continue;
        }
        if (ranked.suggested().isEmpty()) {
          if (!row.current().automaticReviewReasons().isEmpty())
            reviews.add(new AutomaticReview(row.current(), correctionId, reasons));
          continue;
        }
        var values = correction == null ? row.current().raw() : correction.values();
        var comparison = comparison(values, ranked, varietySuffix);
        if (comparison.conflictingGrade()) continue;
        var chosen =
            candidates(ranked).stream()
                .filter(candidate -> ranked.suggested().containsKey(candidate.lotId()))
                .toList();
        var allocations = suggested(ranked);
        matches.add(
            new AutomaticMatch(
                row.current(),
                correctionId,
                market,
                new ConfirmationSnapshot(
                    values,
                    comparison,
                    ranked.reason(),
                    ranked.memoSource(),
                    ranked.rulesVersion(),
                    chosen,
                    allocations,
                    true,
                    List.of())));
      }
    }
    matches.sort(
        Comparator.comparing((AutomaticMatch match) -> match.source().raw().auctionDate())
            .thenComparing(match -> match.confirmation().values().saleAmount() == 0)
            .thenComparingLong(match -> match.source().id()));
    return new AutomaticMatchPlan(
        List.copyOf(matches), List.copyOf(reviews), searchLimitReached, configuration.version());
  }

  /**
   * @param notify adds the connected row to its day's arrival notification (scheduled runs only: a
   *     person who pressed the button already sees the result)
   */
  @Transactional
  boolean confirmAutomaticMatch(AutomaticMatch match, String actor, boolean notify) {
    var current = lock(match.source().id());
    if (!canApplyAutomaticPlan(current, match.source(), match.correctionId())) return false;
    saveConfirmation(current, match.marketId(), match.confirmation(), actor);
    if (notify && current.auctionHouseId() != null)
      notifications.resultsAutoMatched(current.auctionHouseId(), current.raw().auctionDate(), 1, 0);
    return true;
  }

  /**
   * @param notify adds a row newly sent to review to its day's arrival notification (scheduled runs
   *     only)
   */
  @Transactional
  boolean recordAutomaticReview(AutomaticReview review, long rulesVersion, boolean notify) {
    var current = lock(review.source().id());
    if (!canApplyAutomaticPlan(current, review.source(), review.correctionId())
        || !collected.recordMatchReview(
            current, review.correctionId(), rulesVersion, review.reasons())) return false;
    boolean newlyInReview =
        current.automaticReviewReasons().isEmpty() && !review.reasons().isEmpty();
    if (notify && newlyInReview && current.auctionHouseId() != null)
      notifications.resultsAutoMatched(current.auctionHouseId(), current.raw().auctionDate(), 0, 1);
    return true;
  }

  private boolean canApplyAutomaticPlan(Current current, Current expected, Long correctionId) {
    if (current.confirmedObservationId() != null
        || current.autoMatchExcluded()
        || current.observationId() != expected.observationId()
        || !current.status().equals(expected.status())
        || !current.automaticReviewReasons().equals(expected.automaticReviewReasons())
        || current.identityChanged()) return false;
    var correction = collected.latestCorrection(current.observationId());
    return Objects.equals(correction == null ? null : correction.id(), correctionId);
  }

  private void saveConfirmation(
      Current current, Long market, ConfirmationSnapshot confirmation, String actor) {
    saveConfirmations(
        List.of(new PendingConfirmation(current, confirmation)), market, actor, false);
  }

  private record PendingConfirmation(Current current, ConfirmationSnapshot confirmation) {}

  private record SavedAllocation(
      long resultId, CollectedAuctionAllocation allocation, AuctionResultLine line) {}

  /**
   * @param corrected the results replace lines just released from the same lots
   */
  private void saveConfirmations(
      List<PendingConfirmation> pending, Long market, String actor, boolean corrected) {
    var lotIds =
        pending.stream()
            .flatMap(p -> p.confirmation().allocations().stream())
            .map(CollectedAuctionAllocation::lotId)
            .distinct()
            .sorted()
            .toList();
    var targets = documents.lockForLots(lotIds);
    var lockedLots = new LinkedHashMap<Long, AuctionShipmentLot>();
    for (var lotId : lotIds) {
      var lot =
          lots.findRefreshedForUpdateById(lotId).orElseThrow(CollectedAuctionReviewService::stale);
      if (!lot.getShipment().getAuctionHouseId().equals(market)) throw stale();
      lockedLots.put(lotId, lot);
    }
    var saved = new ArrayList<SavedAllocation>();
    var at = TimeConfig.utcNow(clock);
    for (var item : pending) {
      var confirmation = item.confirmation();
      var values = confirmation.values();
      for (var allocation : confirmation.allocations()) {
        var lot = lockedLots.get(allocation.lotId());
        int unitPrice = values.unitPrice() == null ? 0 : values.unitPrice().intValue();
        var memo = confirmation.comparison().memo();
        var line =
            corrected
                ? lot.recordCorrectedCollectedResult(
                    values.auctionDate(),
                    allocation.quantity(),
                    unitPrice,
                    values.grade(),
                    memo,
                    at)
                : lot.recordCollectedResult(
                    values.auctionDate(),
                    allocation.quantity(),
                    unitPrice,
                    values.grade(),
                    memo,
                    at,
                    confirmation.automatic());
        saved.add(new SavedAllocation(item.current().id(), allocation, line));
      }
    }
    lots.flush();
    saved.forEach(
        item ->
            collected.allocate(
                item.resultId(),
                item.allocation().lotId(),
                item.line().getId(),
                item.allocation().quantity()));
    for (var target : targets) {
      documents.updateGrossAmount(
          target.documentId(), lines.sumGrossAmountByLotIds(target.lotIds()));
    }
    pending.forEach(item -> collected.confirm(item.current(), at, actor, item.confirmation()));
  }

  record ConfirmationSnapshot(
      CollectedAuctionRow values,
      Comparison comparison,
      Reason recommendationReason,
      AppliedMemoSource appliedMemoSource,
      Long matchingRulesVersion,
      List<CollectedAuctionCandidate> candidates,
      List<CollectedAuctionAllocation> allocations,
      boolean automatic,
      List<AutomaticReviewReason> automaticReviewReasons) {}

  private static List<CollectedAuctionCandidate> candidates(Recommendation ranked) {
    return ranked.options().stream()
        .map(
            option ->
                new CollectedAuctionCandidate(
                    option.lot().getId(),
                    option.lot().getShipment().getShipmentDate(),
                    option.lot().getVarietyName(),
                    option.lot().getShipmentGrade(),
                    option.capacity(),
                    option.evidence().gradeMatches(),
                    option.evidence().round(),
                    option.evidence().strength(),
                    CollectedAuctionNormalization.normalizedGrade(option.lot().getShipmentGrade())))
        .toList();
  }

  private static List<CollectedAuctionAllocation> suggested(Recommendation ranked) {
    return ranked.suggested().entrySet().stream()
        .sorted(Map.Entry.comparingByKey())
        .map(entry -> new CollectedAuctionAllocation(entry.getKey(), entry.getValue()))
        .toList();
  }

  private static Comparison comparison(
      CollectedAuctionRow values, Recommendation ranked, boolean varietySuffix) {
    return CollectedAuctionNormalization.compare(
        values,
        ranked.appliedMemo(),
        ranked.correctedName() == null ? values.itemName() : ranked.correctedName(),
        varietySuffix);
  }

  Current lock(long id) {
    if (!collected.lock(id)) throw new NotFoundException("수집 경매 결과를 찾을 수 없습니다.");
    return collected.get(id);
  }

  private List<CollectedAuctionCandidate> findCandidates(
      CollectedAuctionRow values,
      long market,
      Comparison comparison,
      AuctionMatchingRules configuration) {
    if (comparison.name() == null) return List.of();
    var end = values.shipmentDate() == null ? values.auctionDate() : values.shipmentDate();
    var start = values.auctionDate().minusDays(AuctionLotMatcher.MAX_SHIPMENT_AGE_DAYS);
    if (end.isAfter(values.auctionDate()) || end.isBefore(start)) return List.of();
    if (values.shipmentDate() != null) start = end;
    var rows =
        lots.findCollectedCandidates(
            List.of(market), start, end, PageRequest.ofSize(CANDIDATE_LIMIT + 1));
    // An incomplete candidate set must not present a misleading unique suggestion.
    if (rows.size() > CANDIDATE_LIMIT) return List.of();
    var matchingLots =
        rows.stream().filter(lot -> matchesName(configuration, comparison.name(), lot)).toList();
    if (matchingLots.isEmpty()) return List.of();
    var history =
        attempts
            .findAllWithResultLinesByLotIdIn(
                matchingLots.stream().map(AuctionShipmentLot::getId).toList())
            .stream()
            .collect(Collectors.groupingBy(attempt -> attempt.getShipmentLot().getId()));
    var comparisonGrade = AuctionGrade.parse(comparison.normalizedGrade());
    return matchingLots.stream()
        .map(
            lot -> {
              var lotGrade = AuctionGrade.parse(lot.getShipmentGrade());
              boolean gradeMatches = comparisonGrade != null && comparisonGrade.matches(lotGrade);
              var attempts = history.getOrDefault(lot.getId(), List.of());
              return new CollectedAuctionCandidate(
                  lot.getId(),
                  lot.getShipment().getShipmentDate(),
                  lot.getVarietyName(),
                  lot.getShipmentGrade(),
                  values.saleAmount() != null && values.saleAmount() > 0
                      ? lot.collectedSaleCapacity(values.auctionDate(), attempts)
                      : lot.collectedResultCapacity(values.auctionDate(), attempts),
                  gradeMatches,
                  null,
                  null,
                  lotGrade == null ? null : lotGrade.normalized());
            })
        .filter(candidate -> candidate.availableQuantity() > 0)
        .sorted(
            Comparator.comparing(CollectedAuctionCandidate::gradeMatches)
                .reversed()
                .thenComparing(CollectedAuctionCandidate::shipmentDate, Comparator.reverseOrder())
                .thenComparing(CollectedAuctionCandidate::lotId))
        .toList();
  }

  private static boolean matchesName(
      AuctionMatchingRules configuration, String name, AuctionShipmentLot lot) {
    String key = CollectedAuctionNormalization.nameKey(name);
    String variety = CollectedAuctionNormalization.nameKey(lot.getVarietyName());
    return !key.isEmpty()
        && (key.equals(variety)
            || key.equals(CollectedAuctionNormalization.nameKey(lot.getItemName()))
            || configuration.aliasesVariety(name, lot.getVarietyName(), lot.getItemName()));
  }

  static ConflictException stale() {
    return new ConflictException("COLLECTED_RESULT_CHANGED", "수집 결과 또는 매칭 후보를 다시 확인해주세요.");
  }

  private static String clean(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }
}
