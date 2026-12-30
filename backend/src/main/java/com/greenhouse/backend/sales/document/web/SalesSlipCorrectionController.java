package com.greenhouse.backend.sales.document.web;

import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.common.api.ErrorResponse;
import com.greenhouse.backend.common.api.PageResponse;
import com.greenhouse.backend.sales.api.document.SalesSlipDocument;
import com.greenhouse.backend.sales.document.application.SalesSlipCorrectionService;
import com.greenhouse.backend.sales.document.application.SalesSlipCorrectionState;
import com.greenhouse.backend.sales.document.application.command.SalesSlipCorrectionCommand;
import com.greenhouse.backend.sales.document.web.dto.SalesSlipInternalMemoRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sales-slips/{salesSlipId}")
@RequiredArgsConstructor
public class SalesSlipCorrectionController {

  private final SalesSlipCorrectionService corrections;

  @Operation(description = "농장 내부용 메모를 바꿉니다. 전표 상태와 관계없이 고칠 수 있고 정정 이력에 넣지 않으며 인쇄하지 않습니다.")
  @PutMapping("/internal-memo")
  public ApiResponse<SalesSlipDocument> updateInternalMemo(
      @PathVariable Long salesSlipId, @Valid @RequestBody SalesSlipInternalMemoRequest request) {
    return ApiResponse.ok(corrections.updateInternalMemo(salesSlipId, request.internalMemo()));
  }

  @Operation(description = "완료된 전표에서 지금 고칠 수 있는 값과 막힌 이유입니다.")
  @GetMapping("/correction")
  public ApiResponse<SalesSlipCorrectionState> getSalesSlipCorrectionState(
      @PathVariable Long salesSlipId) {
    return ApiResponse.ok(corrections.state(salesSlipId));
  }

  @Operation(description = "정정을 저장하면 바뀔 값·수량·금액을 계산합니다. 아무것도 저장하지 않습니다.")
  @PostMapping("/corrections/preview")
  public ApiResponse<SalesSlipCorrectionService.Preview> previewSalesSlipCorrection(
      @PathVariable Long salesSlipId, @Valid @RequestBody SalesSlipCorrectionCommand request) {
    return ApiResponse.ok(corrections.preview(salesSlipId, request));
  }

  @Operation(
      description = "잘못 입력한 완료 전표를 사유와 함께 고칩니다. 실제로 값을 깎거나 돌려받은 것은 가격 조정·반품으로 기록합니다.",
      responses = {
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "정정 결과",
            useReturnTypeSchema = true),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description =
                "SALES_SLIP_CORRECTION_STALE: 그 사이 다른 정정이 저장됨. SALES_SLIP_CORRECTION_BLOCKED: 경매 결과·입금·가격 조정·난 묶음 때문에 고칠 수 없음",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
      })
  @PostMapping("/corrections")
  public ApiResponse<SalesSlipDocument> correctSalesSlip(
      @PathVariable Long salesSlipId,
      @Valid @RequestBody SalesSlipCorrectionCommand.Save request,
      Principal principal) {
    return ApiResponse.ok(
        corrections.correct(
            salesSlipId,
            request.correction(),
            request.reason(),
            principal == null ? null : principal.getName()));
  }

  @Operation(description = "정정 이력을 최근 정정부터 조회합니다.")
  @GetMapping("/corrections")
  public ApiResponse<PageResponse<SalesSlipCorrectionService.Record>> getSalesSlipCorrections(
      @PathVariable Long salesSlipId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "10") int size) {
    return ApiResponse.ok(corrections.history(salesSlipId, page, size));
  }
}
