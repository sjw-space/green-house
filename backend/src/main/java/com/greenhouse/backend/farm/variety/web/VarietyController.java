package com.greenhouse.backend.farm.variety.web;

import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.common.api.PageResponse;
import com.greenhouse.backend.farm.variety.application.SlipVarietyService;
import com.greenhouse.backend.farm.variety.application.VarietyMergeService;
import com.greenhouse.backend.farm.variety.application.VarietyService;
import com.greenhouse.backend.farm.variety.web.dto.SlipVarietyRequest;
import com.greenhouse.backend.farm.variety.web.dto.SlipVarietyResponse;
import com.greenhouse.backend.farm.variety.web.dto.VarietyConnectedOrchidGroupResponse;
import com.greenhouse.backend.farm.variety.web.dto.VarietyCreateRequest;
import com.greenhouse.backend.farm.variety.web.dto.VarietyGeneraResponse;
import com.greenhouse.backend.farm.variety.web.dto.VarietyMergePreviewResponse;
import com.greenhouse.backend.farm.variety.web.dto.VarietyMergeRequest;
import com.greenhouse.backend.farm.variety.web.dto.VarietyMergeResponse;
import com.greenhouse.backend.farm.variety.web.dto.VarietyResponse;
import com.greenhouse.backend.farm.variety.web.dto.VarietyUpdateRequest;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/varieties")
@RequiredArgsConstructor
public class VarietyController {

  private final VarietyService varietyService;
  private final VarietyMergeService varietyMergeService;
  private final SlipVarietyService slipVarietyService;

  @GetMapping
  public ApiResponse<PageResponse<VarietyResponse>> getVarieties(
      @RequestParam(required = false) String keyword,
      @RequestParam(required = false) String genus,
      @RequestParam(required = false) Boolean active,
      @RequestParam(required = false) Boolean unnamed,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "10") int size) {
    return ApiResponse.ok(varietyService.getVarieties(keyword, genus, active, unnamed, page, size));
  }

  @GetMapping("/genera")
  public ApiResponse<VarietyGeneraResponse> getGenera() {
    return ApiResponse.ok(varietyService.getGenera());
  }

  /** Entries for slip lines that cannot name one cultivar. Without a keyword, the usual ones. */
  @GetMapping("/slip-names")
  public ApiResponse<List<SlipVarietyResponse>> getSlipVarieties(
      @RequestParam(required = false) String keyword) {
    return ApiResponse.ok(slipVarietyService.search(keyword));
  }

  /** Gives the chosen entry an id. Asking again returns the same one. */
  @PostMapping("/slip-names")
  public ApiResponse<SlipVarietyResponse> useSlipVariety(
      @Valid @RequestBody SlipVarietyRequest request) {
    return ApiResponse.ok(slipVarietyService.use(request));
  }

  @GetMapping("/{varietyId}")
  public ApiResponse<VarietyResponse> getVariety(@PathVariable Long varietyId) {
    return ApiResponse.ok(varietyService.getVariety(varietyId));
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ApiResponse<VarietyResponse> create(@Valid @RequestBody VarietyCreateRequest request) {
    return ApiResponse.ok(varietyService.create(request));
  }

  @PatchMapping("/{varietyId}")
  public ApiResponse<VarietyResponse> update(
      @PathVariable Long varietyId, @Valid @RequestBody VarietyUpdateRequest request) {
    return ApiResponse.ok(varietyService.update(varietyId, request));
  }

  @PatchMapping("/{varietyId}/deactivate")
  public ApiResponse<VarietyResponse> deactivate(@PathVariable Long varietyId) {
    return ApiResponse.ok(varietyService.deactivate(varietyId));
  }

  @DeleteMapping("/{varietyId}")
  public ApiResponse<Void> delete(@PathVariable Long varietyId) {
    varietyService.delete(varietyId);
    return ApiResponse.ok(null);
  }

  @GetMapping("/{varietyId}/orchid-groups")
  public ApiResponse<List<VarietyConnectedOrchidGroupResponse>> getOrchidGroups(
      @PathVariable Long varietyId) {
    return ApiResponse.ok(varietyService.getOrchidGroups(varietyId));
  }

  /** Both varieties side by side, before one is chosen to stay. */
  @GetMapping("/{varietyId}/merge-preview")
  public ApiResponse<VarietyMergePreviewResponse> previewVarietyMerge(
      @PathVariable Long varietyId, @RequestParam Long otherVarietyId) {
    return ApiResponse.ok(varietyMergeService.preview(varietyId, otherVarietyId));
  }

  /** Merges another variety into this one. It cannot be undone. */
  @PostMapping("/{varietyId}/merge")
  public ApiResponse<VarietyResponse> mergeVariety(
      @PathVariable Long varietyId,
      @Valid @RequestBody VarietyMergeRequest request,
      Principal principal) {
    return ApiResponse.ok(
        varietyMergeService.merge(
            varietyId, request, principal == null ? null : principal.getName()));
  }

  /** Varieties merged into this one, latest first, up to 100. */
  @GetMapping("/{varietyId}/merges")
  public ApiResponse<List<VarietyMergeResponse>> getVarietyMerges(@PathVariable Long varietyId) {
    return ApiResponse.ok(varietyMergeService.history(varietyId));
  }
}
