package com.greenhouse.backend.work.operation.application;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.work.api.operation.WorkOperationStatus;
import com.greenhouse.backend.work.api.operation.WorkTypeTemplate;
import com.greenhouse.backend.work.operation.domain.WorkType;
import com.greenhouse.backend.work.operation.domain.WorkTypeCategory;
import com.greenhouse.backend.work.operation.domain.WorkTypeDefinition;
import com.greenhouse.backend.work.operation.repository.WorkOperationRepository;
import com.greenhouse.backend.work.operation.repository.WorkTypeOperationCount;
import com.greenhouse.backend.work.operation.repository.WorkTypeRepository;
import com.greenhouse.backend.work.operation.web.dto.WorkTypeCreateRequest;
import com.greenhouse.backend.work.operation.web.dto.WorkTypeMetadataResponse;
import com.greenhouse.backend.work.operation.web.dto.WorkTypeReorderRequest;
import com.greenhouse.backend.work.operation.web.dto.WorkTypeResponse;
import com.greenhouse.backend.work.operation.web.dto.WorkTypeUpdateRequest;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class WorkTypeService {

  /** Operations that still run: a type turned inactive keeps executing them. */
  private static final Set<WorkOperationStatus> OPEN_STATUSES =
      EnumSet.of(
          WorkOperationStatus.PLANNED, WorkOperationStatus.IN_PROGRESS, WorkOperationStatus.PAUSED);

  private final WorkTypeRepository workTypeRepository;
  private final WorkOperationRepository workOperationRepository;

  @Transactional(readOnly = true)
  public List<WorkTypeResponse> getWorkTypes(boolean includeInactive) {
    List<WorkType> workTypes =
        includeInactive
            ? workTypeRepository.findAllByOrderBySortOrderAscIdAsc()
            : workTypeRepository.findAllByActiveTrueOrderBySortOrderAscIdAsc();
    return toResponses(workTypes);
  }

  @Transactional(readOnly = true)
  public WorkTypeMetadataResponse getMetadata() {
    return new WorkTypeMetadataResponse(
        Arrays.stream(WorkTypeTemplate.values())
            .filter(WorkTypeTemplate::isCustomTypeAllowed)
            .toList());
  }

  public WorkTypeResponse create(WorkTypeCreateRequest request) {
    validateCustomTemplate(request.template());
    String name = normalizeRequired(request.name());
    validateUniqueName(name, null);
    WorkType workType =
        new WorkType(
            "CUSTOM_"
                + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(),
            name,
            request.template(),
            false,
            false,
            true,
            nextSortOrder());
    return WorkTypeResponse.from(workTypeRepository.save(workType), false, 0);
  }

  public WorkTypeResponse update(Long id, WorkTypeUpdateRequest request) {
    WorkType workType = getById(id);
    if (!workType.isSettingsEditable()) {
      throw new ConflictException("WORK_TYPE_NOT_EDITABLE", "이 작업 유형은 설정에서 바꿀 수 없습니다.");
    }
    validateCustomTemplate(request.template());
    String name = normalizeRequired(request.name());
    validateUniqueName(name, id);
    boolean used = workOperationRepository.existsByWorkType_Id(id);
    if (used && request.template() != workType.getTemplate()) {
      throw new ConflictException(
          "WORK_TYPE_TEMPLATE_LOCKED", "작업 기록이 있는 유형은 입력 양식을 바꿀 수 없습니다.");
    }
    workType.update(name, request.template(), request.active());
    return WorkTypeResponse.from(
        workType,
        used,
        workOperationRepository.countByWorkType_IdAndStatusIn(id, OPEN_STATUSES));
  }

  /**
   * Reorders the general work types among themselves. They keep the sort positions they already
   * hold, so structure-change and other types stay where they are.
   */
  public List<WorkTypeResponse> reorder(WorkTypeReorderRequest request) {
    List<WorkType> workTypes = workTypeRepository.findAllByOrderBySortOrderAscIdAsc();
    List<WorkType> general =
        workTypes.stream().filter(type -> type.category() == WorkTypeCategory.GENERAL).toList();
    List<Long> orderedIds = request.orderedIds();
    Set<Long> generalIds = general.stream().map(WorkType::getId).collect(Collectors.toSet());
    if (orderedIds.size() != generalIds.size() || !new HashSet<>(orderedIds).equals(generalIds)) {
      throw new ConflictException(
          "WORK_TYPE_REORDER_INVALID", "일반 작업 목록이 바뀌었습니다. 새로 불러온 뒤 다시 정렬해 주세요.");
    }
    List<Integer> positions = general.stream().map(WorkType::getSortOrder).sorted().toList();
    Map<Long, WorkType> byId =
        general.stream().collect(Collectors.toMap(WorkType::getId, Function.identity()));
    for (int index = 0; index < orderedIds.size(); index++) {
      byId.get(orderedIds.get(index)).changeSortOrder(positions.get(index));
    }
    return toResponses(workTypeRepository.findAllByOrderBySortOrderAscIdAsc());
  }

  @Transactional(readOnly = true)
  public WorkType getActiveForCreate(Long workTypeId) {
    WorkType workType = getById(workTypeId);
    if (!workType.isManualCreateAllowed()) {
      throw new IllegalArgumentException("Work type is not available for manual records.");
    }
    return workType;
  }

  @Transactional(readOnly = true)
  public WorkType getActiveForPlan(Long workTypeId) {
    WorkType workType = getById(workTypeId);
    if (workType.isPeriodOperationAllowed()) {
      return workType;
    }
    throw new IllegalArgumentException("기간 작업으로 계획할 수 없는 작업 유형입니다.");
  }

  @Transactional(readOnly = true)
  public WorkType getMovementType() {
    return workTypeRepository
        .findByCode(WorkTypeDefinition.MOVEMENT.name())
        .orElseThrow(() -> new NotFoundException("Movement work type not found."));
  }

  @Transactional(readOnly = true)
  public WorkType getByCode(String code) {
    return workTypeRepository
        .findByCode(code)
        .orElseThrow(() -> new NotFoundException("Work type not found."));
  }

  private List<WorkTypeResponse> toResponses(List<WorkType> workTypes) {
    Set<Long> usedIds = new HashSet<>(workOperationRepository.findUsedWorkTypeIds());
    Map<Long, Long> openCounts =
        workOperationRepository.countByWorkTypeAndStatusIn(OPEN_STATUSES).stream()
            .collect(
                Collectors.toMap(
                    WorkTypeOperationCount::workTypeId, WorkTypeOperationCount::operationCount));
    return workTypes.stream()
        .map(
            workType ->
                WorkTypeResponse.from(
                    workType,
                    usedIds.contains(workType.getId()),
                    openCounts.getOrDefault(workType.getId(), 0L)))
        .toList();
  }

  private WorkType getById(Long id) {
    if (id == null) {
      throw new IllegalArgumentException("작업 유형을 선택해 주세요.");
    }
    return workTypeRepository
        .findById(id)
        .orElseThrow(() -> new NotFoundException("작업 유형을 찾을 수 없습니다."));
  }

  private int nextSortOrder() {
    return workTypeRepository.findAllByOrderBySortOrderAscIdAsc().stream()
            .mapToInt(WorkType::getSortOrder)
            .max()
            .orElse(0)
        + 1;
  }

  private void validateCustomTemplate(WorkTypeTemplate template) {
    if (!template.isCustomTypeAllowed()) {
      throw new IllegalArgumentException("사용자 작업 유형에서 지원하지 않는 템플릿입니다.");
    }
  }

  private void validateUniqueName(String name, Long id) {
    if (workTypeRepository.existsByNameAndIdNot(name, id == null ? -1L : id)) {
      throw new ConflictException("WORK_TYPE_NAME_DUPLICATE", "같은 이름의 작업 유형이 이미 있습니다.");
    }
  }

  private String normalizeRequired(String value) {
    String normalized = value == null ? null : value.trim();
    if (normalized == null || normalized.isEmpty()) {
      throw new IllegalArgumentException("작업 유형 이름을 입력해 주세요.");
    }
    return normalized;
  }
}
