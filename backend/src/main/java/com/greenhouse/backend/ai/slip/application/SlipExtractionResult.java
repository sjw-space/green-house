package com.greenhouse.backend.ai.slip.application;

import com.greenhouse.backend.common.search.NameIndex;
import com.greenhouse.backend.sales.api.document.SalesType;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

public record SlipExtractionResult(
    String requestId,
    SalesType salesType,
    String saleDate,
    String partnerName,
    Long partnerId,
    String rawPartnerName,
    String memo,
    List<Item> items,
    List<String> warnings,
    @Schema(description = "AI 자체 평가 신뢰도(0~100). 실제 정답률이 아닙니다.") Integer confidence,
    Integer imageLongEdge,
    Integer attempts,
    List<SlipFieldReview> reviewFields,
    @Schema(description = "사진의 값과 다르게 제안한 항목의 원문과 근거") List<SlipCorrection> corrections,
    List<SharedQuantity> sharedQuantities,
    @Schema(description = "연결하지 못한 거래처의 선택 후보") List<NameCandidate> partnerCandidates) {
  @Schema(name = "AiSlipSharedQuantity", description = "여러 품목에 함께 적힌 수량. 품목별 수량 합이 같아야 한다.")
  public record SharedQuantity(List<Integer> itemIndexes, Integer quantity) {}

  @Schema(name = "AiSlipNameCandidate")
  public record NameCandidate(
      Long id,
      String name,
      @Schema(nullable = true) String genus,
      @Schema(description = "등록 이름과 일치한 방식") NameIndex.Kind match) {}

  @Schema(name = "AiSlipExtractionItem")
  public record Item(
      String itemName,
      String genus,
      Long varietyId,
      String rawItemName,
      String rawGenus,
      String spec,
      Integer unit,
      Integer boxes,
      @Schema(nullable = true, description = "상자 외에 따로 적힌 낱개 수량") Integer looseQuantity,
      Integer quantity,
      Integer unitPrice,
      @Schema(nullable = true, description = "사진에 적힌 금액") Long amount,
      Long calculatedAmount,
      String memo,
      @Schema(nullable = true, description = "취소선·서비스 표기") SlipModelResult.Mark mark,
      @Schema(description = "연결하지 못한 품종의 선택 후보") List<NameCandidate> varietyCandidates) {}
}
