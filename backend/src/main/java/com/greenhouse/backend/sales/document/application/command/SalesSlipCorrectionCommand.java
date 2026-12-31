package com.greenhouse.backend.sales.document.application.command;

import com.greenhouse.backend.sales.document.application.command.SalesSlipItemInput.UnitDeserializer;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import tools.jackson.databind.annotation.JsonDeserialize;

@Schema(name = "SalesSlipCorrectionInput", description = "정정한 뒤의 전표 값 전체. 목록에 없는 기존 품목은 빼는 것으로 본다.")
public record SalesSlipCorrectionCommand(
    @NotNull @Schema(description = "화면이 읽은 정정 횟수. 그 사이 다른 정정이 있으면 409") Integer correctionCount,
    @NotNull LocalDate saleDate,
    @Schema(nullable = true, description = "인쇄되는 전표 메모. 없으면 지운다") @Size(max = 1000) String memo,
    @Schema(nullable = true, description = "인쇄되지 않는 메모. 없으면 지운다. 정정 이력에 남기지 않는다") @Size(max = 1000)
        String internalMemo,
    @NotNull @Size(min = 1, max = 200) List<@NotNull @Valid Item> items) {

  @Schema(name = "SalesSlipCorrectionItemInput")
  public record Item(
      @Schema(nullable = true, description = "기존 품목 ID. 없으면 새 품목") Long itemId,
      @Schema(nullable = true, description = "품종 ID. 기존 품목에서 생략하면 품종을 바꾸지 않는다") @Min(1)
          Long varietyId,
      @Schema(nullable = true) @Size(max = 100) String spec,
      @Schema(nullable = true) @Min(1) @JsonDeserialize(using = UnitDeserializer.class)
          Integer unit,
      @Schema(nullable = true) @Min(1) @JsonDeserialize(using = UnitDeserializer.class)
          Integer boxes,
      @NotNull @Min(1) @JsonDeserialize(using = UnitDeserializer.class) Integer quantity,
      @Schema(nullable = true, description = "일반 판매 단가. 생략하면 바꾸지 않는다. 경매 전표에서는 쓰지 않는다")
          @Min(0)
          @JsonDeserialize(using = UnitDeserializer.class)
          Integer unitPrice,
      @Schema(nullable = true, description = "인쇄되는 품목 메모. 없으면 지운다") @Size(max = 1000)
          String memo) {}

  @Schema(name = "SalesSlipCorrectionRequest")
  public record Save(
      @NotNull @Valid SalesSlipCorrectionCommand correction,
      @NotBlank @Size(max = 500) String reason) {}
}
