package com.greenhouse.backend.sales.document.web.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;

public record SalesSlipInternalMemoRequest(
    @Schema(nullable = true, description = "비우면 메모를 지운다") @Size(max = 1000) String internalMemo) {}
