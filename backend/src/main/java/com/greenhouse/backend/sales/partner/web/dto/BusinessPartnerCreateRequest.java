package com.greenhouse.backend.sales.partner.web.dto;

import com.greenhouse.backend.sales.api.partner.PartnerType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record BusinessPartnerCreateRequest(
    @NotBlank @Size(max = 150) String name,
    @Schema(description = "거래처의 다른 이름. 여러 개는 쉼표로 구분한다.") @Size(max = 150) String alias,
    @NotNull PartnerType partnerType,
    @Size(max = 100) String ownerName,
    @Size(max = 50) String phone,
    @Size(max = 1000) String address,
    @Size(max = 1000) String memo) {}
