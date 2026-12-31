package com.greenhouse.backend.auth.dto;

import com.greenhouse.backend.auth.AuthProfile;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProfileNameRequest(
    @NotBlank @Size(max = AuthProfile.MAX_DISPLAY_NAME) String displayName) {}
