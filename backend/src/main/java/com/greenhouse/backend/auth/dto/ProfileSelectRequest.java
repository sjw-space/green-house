package com.greenhouse.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record ProfileSelectRequest(@NotBlank String profileId) {}
