package com.greenhouse.backend.auth.dto;

import com.greenhouse.backend.auth.AuthRole;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The signed-in user. With profiles, {@code username} is the chosen profile id, or the shared
 * account while {@code profileRequired} is true.
 */
public record AuthenticatedUserResponse(
    String username,
    @Schema(nullable = true) String displayName,
    AuthRole role,
    boolean profileRequired) {}
