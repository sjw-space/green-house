package com.greenhouse.backend.work.operation.web.dto;

import com.greenhouse.backend.work.api.operation.WorkTypeTemplate;
import com.greenhouse.backend.work.api.operation.WorkTypeWorkflow;
import com.greenhouse.backend.work.api.target.WorkTargetReferenceType;
import com.greenhouse.backend.work.operation.domain.WorkRegistrationMode;
import com.greenhouse.backend.work.operation.domain.WorkType;
import com.greenhouse.backend.work.operation.domain.WorkTypeCategory;
import java.util.List;

public record WorkTypeResponse(
    Long id,
    String code,
    String name,
    WorkTypeTemplate template,
    boolean defaultType,
    boolean systemType,
    boolean active,
    int sortOrder,
    boolean settingsEditable,
    List<WorkRegistrationMode> registrationModes,
    WorkTypeWorkflow workflow,
    WorkTargetReferenceType targetSource,
    WorkTypeCategory category,
    boolean templateEditable,
    long openOperationCount) {

  /**
   * @param used whether any work operation refers to the type; past records read the current
   *     template, so a used type keeps it
   * @param openOperationCount planned, in-progress and paused operations of the type
   */
  public static WorkTypeResponse from(WorkType workType, boolean used, long openOperationCount) {
    return new WorkTypeResponse(
        workType.getId(),
        workType.getCode(),
        workType.getName(),
        workType.getTemplate(),
        workType.isDefaultType(),
        workType.isSystemType(),
        workType.isActive(),
        workType.getSortOrder(),
        workType.isSettingsEditable(),
        workType.registrationModes(),
        workType.workflow(),
        workType.registrationTargetSource(),
        workType.category(),
        workType.isSettingsEditable() && !used,
        openOperationCount);
  }
}
