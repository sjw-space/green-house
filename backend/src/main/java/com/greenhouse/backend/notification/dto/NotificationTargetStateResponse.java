package com.greenhouse.backend.notification.dto;

import com.greenhouse.backend.notification.api.NotificationTargetState;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.Map;

/** A target of a notification and its state now, as the owning module judges it. */
public record NotificationTargetStateResponse(
    String kind,
    String ref,
    NotificationTargetState state,
    @Schema(description = "소유 모듈이 알려 주는 표시용 값(이름·날짜·수량). 없으면 비어 있다") Map<String, String> facts) {}
