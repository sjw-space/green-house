package com.greenhouse.backend.sales.auction.web;

import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.common.api.ErrorResponse;
import com.greenhouse.backend.common.api.PageRequests;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionAutoMatchService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionAutoMatchService.AutoMatchPreview;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionAutoMatchService.AutoMatchResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionConnectionService.ConnectionChangePreview;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReadService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReadService.FaxAuctionResultGroupLocation;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReadService.FaxAuctionResultGroupPage;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReadService.FaxAuctionResultRow;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReadService.FaxOriginalPage;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReadService.FaxResultPage;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReadService.ReviewStatus;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CollectedAuctionResultDetail;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.ConfirmCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.CorrectCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.PreviewCollectedAuctionCorrection;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionReviewService.UnlinkCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.AddCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.AddedAuctionResultPreview;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.CollectedAuctionExclusionPreview;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.ExcludeCollectedAuctionResult;
import com.greenhouse.backend.sales.auction.application.CollectedAuctionRowService.PreviewAddedAuctionResult;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auction-results")
@RequiredArgsConstructor
public class FaxAuctionResultController {

  private final CollectedAuctionReadService source;
  private final CollectedAuctionReviewService review;
  private final CollectedAuctionAutoMatchService autoMatch;
  private final CollectedAuctionRowService rows;

  @GetMapping("/groups")
  public ApiResponse<FaxAuctionResultGroupPage> groups(
      @RequestParam(required = false) LocalDate from,
      @RequestParam(required = false) LocalDate to,
      @RequestParam(required = false) Long auctionHouseId,
      @RequestParam(required = false) String auctionNumber,
      @RequestParam(defaultValue = "false") boolean reviewOnly,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    PageRequests.validate(page, size);
    if (from != null && to != null && from.isAfter(to)) {
      throw new IllegalArgumentException("종료일은 시작일 이후여야 합니다.");
    }
    return ApiResponse.ok(
        source.groups(from, to, auctionHouseId, clean(auctionNumber), reviewOnly, page, size));
  }

  /**
   * One group by its key and its position in the unfiltered list, for opening it directly (a
   * notification target) on the list page that holds it. Omit a value to find results without a
   * date or house.
   */
  @GetMapping("/group")
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "200",
      useReturnTypeSchema = true)
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "404",
      description = "해당 경매일·경매장의 결과가 없음",
      content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  public ApiResponse<FaxAuctionResultGroupLocation> group(
      @RequestParam(required = false) LocalDate auctionDate,
      @RequestParam(required = false) Long auctionHouseId) {
    return ApiResponse.ok(source.group(auctionDate, auctionHouseId));
  }

  @GetMapping("/rows")
  public ApiResponse<FaxResultPage<FaxAuctionResultRow>> rows(
      @RequestParam(required = false) LocalDate auctionDate,
      @RequestParam(required = false) Long auctionHouseId,
      @RequestParam(required = false) String auctionNumber,
      @RequestParam(required = false) ReviewStatus status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "30") int size) {
    PageRequests.validate(page, size);
    return ApiResponse.ok(
        source.rows(auctionDate, auctionHouseId, clean(auctionNumber), status, page, size));
  }

  /** Adds a row the reading missed to an auction day. */
  @PostMapping("/rows")
  public ApiResponse<CollectedAuctionResultDetail> addRow(
      @Valid @RequestBody AddCollectedAuctionResult request, Principal principal) {
    source.requireReviewEnabled();
    return ApiResponse.ok(rows.add(request, principal == null ? null : principal.getName()));
  }

  /** What adding a row would change, and the row that already has its number. */
  @PostMapping("/rows/preview")
  public ApiResponse<AddedAuctionResultPreview> previewAddRow(
      @Valid @RequestBody PreviewAddedAuctionResult request) {
    source.requireReviewEnabled();
    return ApiResponse.ok(rows.previewAddition(request));
  }

  @GetMapping("/{id}")
  public ApiResponse<CollectedAuctionResultDetail> detail(@PathVariable long id) {
    source.requireReviewEnabled();
    return ApiResponse.ok(review.detail(id));
  }

  @GetMapping("/{id}/source-image")
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "200",
      useReturnTypeSchema = true)
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "404",
      description = "팩스 원본 사진을 열 수 없음",
      content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  public ResponseEntity<ApiResponse<FaxOriginalPage>> sourceImage(
      @PathVariable long id, @RequestParam(required = false) Integer page) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(ApiResponse.ok(source.originalPage(id, page)));
  }

  @GetMapping("/auto-match/preview")
  public ApiResponse<AutoMatchPreview> previewAutomaticMatching() {
    source.requireReviewEnabled();
    return ApiResponse.ok(autoMatch.preview());
  }

  @PostMapping("/auto-match")
  public ApiResponse<AutoMatchResult> autoMatch(
      @RequestParam(required = false) Long rulesVersion, Principal principal) {
    source.requireReviewEnabled();
    return ApiResponse.ok(
        autoMatch.autoMatch(principal == null ? null : principal.getName(), rulesVersion));
  }

  @PostMapping("/{id}/corrections")
  public ApiResponse<CollectedAuctionResultDetail> correct(
      @PathVariable long id,
      @Valid @RequestBody CorrectCollectedAuctionResult request,
      Principal principal) {
    source.requireReviewEnabled();
    return ApiResponse.ok(
        review.correct(id, request, principal == null ? null : principal.getName()));
  }

  /** What saving a correction of a linked row would change. */
  @PostMapping("/{id}/corrections/preview")
  public ApiResponse<ConnectionChangePreview> previewCorrection(
      @PathVariable long id, @Valid @RequestBody PreviewCollectedAuctionCorrection request) {
    source.requireReviewEnabled();
    return ApiResponse.ok(review.previewCorrection(id, request));
  }

  /** What releasing the link of a row would change, or why it cannot be released. */
  @GetMapping("/{id}/unlink/preview")
  public ApiResponse<ConnectionChangePreview> previewUnlink(@PathVariable long id) {
    source.requireReviewEnabled();
    return ApiResponse.ok(review.previewUnlink(id));
  }

  @PostMapping("/{id}/unlink")
  public ApiResponse<CollectedAuctionResultDetail> unlink(
      @PathVariable long id,
      @Valid @RequestBody UnlinkCollectedAuctionResult request,
      Principal principal) {
    source.requireReviewEnabled();
    return ApiResponse.ok(
        review.unlink(id, request, principal == null ? null : principal.getName()));
  }

  /** What excluding a row would change, or why its link cannot be released. */
  @GetMapping("/{id}/exclude/preview")
  public ApiResponse<CollectedAuctionExclusionPreview> previewExclude(@PathVariable long id) {
    source.requireReviewEnabled();
    return ApiResponse.ok(rows.previewExclusion(id));
  }

  /** Leaves a row out of the totals and the matching without deleting it. */
  @PostMapping("/{id}/exclude")
  public ApiResponse<CollectedAuctionResultDetail> exclude(
      @PathVariable long id,
      @Valid @RequestBody ExcludeCollectedAuctionResult request,
      Principal principal) {
    source.requireReviewEnabled();
    return ApiResponse.ok(
        rows.exclude(id, request, principal == null ? null : principal.getName()));
  }

  @PostMapping("/{id}/restore")
  public ApiResponse<CollectedAuctionResultDetail> restore(
      @PathVariable long id, Principal principal) {
    source.requireReviewEnabled();
    return ApiResponse.ok(rows.restore(id, principal == null ? null : principal.getName()));
  }

  @PostMapping("/{id}/confirm")
  public ApiResponse<CollectedAuctionResultDetail> confirm(
      @PathVariable long id,
      @Valid @RequestBody ConfirmCollectedAuctionResult request,
      Principal principal) {
    source.requireReviewEnabled();
    return ApiResponse.ok(
        review.confirm(id, request, principal == null ? null : principal.getName()));
  }

  private static String clean(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }
}
