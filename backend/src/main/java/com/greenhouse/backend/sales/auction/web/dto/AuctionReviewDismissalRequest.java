package com.greenhouse.backend.sales.auction.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AuctionReviewDismissalRequest(
    @NotBlank @Size(max = 500) String reason, @NotBlank @Size(max = 100) String idempotencyKey) {}
