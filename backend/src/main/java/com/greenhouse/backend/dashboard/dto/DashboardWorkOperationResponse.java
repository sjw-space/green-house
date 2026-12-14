package com.greenhouse.backend.dashboard.dto;

import com.greenhouse.backend.work.api.operation.WorkOperationStatus;
import com.greenhouse.backend.work.api.operation.WorkTypeTemplate;
import java.time.LocalDate;

public record DashboardWorkOperationResponse(
    Long id,
    LocalDate workDate,
    String workType,
    WorkTypeTemplate workTypeTemplate,
    String title,
    WorkOperationStatus status) {}
