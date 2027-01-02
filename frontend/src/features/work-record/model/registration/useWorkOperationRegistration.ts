"use client";

import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { House, WorkTargetPreview, WorkType } from "@/entities/farm/types";
import { getSchedulableWorkTypes } from "@/entities/farm/workTypes";
import {
  createCompletedWorkOperation,
  createInboundPottingPlansBatch,
  createWorkOperationsBatch,
  previewWorkOperationTargets,
} from "../../api/workRecordApi";
import type {
  WorkOperationFormState,
  WorkTargetGroupChoice,
  WorkTargetPreviewPayload,
} from "../types";
import {
  buildCompletedRecordPayload,
  buildWorkTitle,
  countAutoSplitWorks,
  createInitialWorkOperationForm,
  getSaveUnavailableReason,
  getVisibleWorkDetails,
  type WorkRegistrationMode,
} from "./workOperationRegistration";
import {
  buildWorkTargetSourceFromForm,
  buildWorkTargetSourceFromGroupChoice,
  farmWorkTargetSource,
} from "../workTargetSource";
import { getIncludedTargets } from "./targetSelection";
import { inboundPottingCandidatesQueryOptions } from "../workRecordQueryOptions";
import { getWorkTypeDefinition } from "../work-types/workTypeDefinition";
import { deriveWorkTargetSelectionOptions } from "./workTargetSelectionOptions";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { createPendingCreationRequestKey } from "@/shared/lib/pendingCreationRequestKey";
import { createUuid } from "@/shared/lib/id";

export function useWorkOperationRegistration({
  houses,
  onClose,
  onSaved,
  presetOrchidGroupIds = [],
  presetPreview = null,
  presetWorkTypeCode,
  workTypes,
}: {
  houses: House[];
  onClose: () => void;
  onSaved?: () => void;
  presetOrchidGroupIds?: number[];
  presetPreview?: WorkTargetPreview | null;
  presetWorkTypeCode?: string;
  workTypes: WorkType[];
}) {
  const { businessDate } = useRuntimeContext();
  const [planKeys] = useState(() =>
    createPendingCreationRequestKey(
      "greenhouse:work-plan-create-request:v1",
      createUuid,
      () => window.sessionStorage,
    ),
  );
  const [recordKeys] = useState(() =>
    createPendingCreationRequestKey(
      "greenhouse:work-record-create-request:v1",
      createUuid,
      () => window.sessionStorage,
    ),
  );
  const targetLocked = presetOrchidGroupIds.length > 0;
  const schedulableWorkTypes = getSchedulableWorkTypes(workTypes).filter(
    (workType) =>
      getWorkTypeDefinition(workType).category != null &&
      (!targetLocked ||
        getWorkTypeDefinition(workType).targetSource === "ORCHID_GROUP"),
  );
  const initialWorkType =
    schedulableWorkTypes.find(
      (workType) => workType.code === presetWorkTypeCode,
    ) ?? schedulableWorkTypes[0];
  const [form, setForm] = useState<WorkOperationFormState>(() =>
    createInitialWorkOperationForm(businessDate, initialWorkType),
  );
  const [preview, setPreview] = useState<WorkTargetPreview | null>(
    () => presetPreview,
  );
  const [excludedIds, setExcludedIds] = useState<Set<number>>(new Set());
  const [manualIds, setManualIds] = useState<Set<number>>(
    () => new Set(presetOrchidGroupIds),
  );
  const [registrationMode, setRegistrationMode] =
    useState<WorkRegistrationMode>("RECORD");
  const [inboundRecordIds, setInboundRecordIds] = useState<Set<number>>(
    new Set(),
  );
  const [targetSelectorOpen, setTargetSelectorOpen] = useState(false);
  const [recordResultOpen, setRecordResultOpen] = useState(false);
  /** The name of a group, or `농장 전체`. Null for what was picked one by one. */
  const [targetLabel, setTargetLabel] = useState<string | null>(null);
  const { orchidGroups } = useMemo(
    () => deriveWorkTargetSelectionOptions(houses),
    [houses],
  );
  const [targetsLoading, setTargetsLoading] = useState(false);
  // Only the answer to the last choice counts, in whatever order they come.
  const targetRequest = useRef(0);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const selectedWorkType = schedulableWorkTypes.find(
    (workType) => String(workType.id) === form.workTypeId,
  );
  const workTypeDefinition = getWorkTypeDefinition(selectedWorkType);
  const isInboundPotting = workTypeDefinition.targetSource === "INBOUND_RECORD";
  const isStructureChange = workTypeDefinition.workflow !== "GENERIC";
  const inboundQuery = useQuery({
    ...inboundPottingCandidatesQueryOptions(),
    enabled: isInboundPotting,
  });
  const inboundTargets = useMemo(
    () =>
      (inboundQuery.data ?? []).filter((candidate) =>
        inboundRecordIds.has(candidate.id),
      ),
    [inboundQuery.data, inboundRecordIds],
  );
  // The choice stays when the work type changes. Only the whole farm is not for every type: it is
  // left out while such a type is chosen, and is back with the next one.
  const farmNotAllowed = isStructureChange && form.sourceScopeType === "FARM";
  const targetPreview = farmNotAllowed ? null : preview;
  const includedTargets = useMemo(
    () => getIncludedTargets(targetPreview, excludedIds),
    [excludedIds, targetPreview],
  );
  const recordTargetIds = includedTargets.flatMap((target) =>
    target.orchidGroupId == null ? [] : [target.orchidGroupId],
  );
  const targetCount = isInboundPotting
    ? inboundTargets.length
    : includedTargets.length;
  const targetQuantity = isInboundPotting
    ? inboundTargets.reduce(
        (sum, item) =>
          sum + (item.actualQuantity ?? item.estimatedQuantity ?? 0),
        0,
      )
    : includedTargets.reduce((sum, target) => sum + target.quantitySnapshot, 0);
  const saveUnavailableReason = getSaveUnavailableReason({
    form,
    registrationMode,
    selectedWorkType,
    targetCount,
    targetsLoading: isInboundPotting ? inboundQuery.isFetching : targetsLoading,
  });

  function updateForm<K extends WorkFormField>(field: K, value: string) {
    setIsDirty(true);
    setForm((current) => ({ ...current, [field]: value }));
  }

  /** The targets stay. */
  function selectWorkType(workType: WorkType) {
    if (workType.id === selectedWorkType?.id) return;
    const groupLabel = isGroupScope(form.sourceScopeType) ? targetLabel : null;
    setErrorMessage(null);
    setForm((current) => ({
      ...current,
      workTypeId: String(workType.id),
      title: buildWorkTitle(workType, groupLabel),
    }));
    setRegistrationMode("RECORD");
  }

  async function loadPreview() {
    const targetSource = buildWorkTargetSourceFromForm(form, manualIds);
    if (!targetSource) return;
    await loadTargetPreview(targetSource);
  }

  async function selectFarmTarget() {
    setIsDirty(true);
    setForm((current) => ({
      ...current,
      sourceScopeType: "FARM",
      derivedGroupKey: "",
      collectionId: "",
      title: titleWithoutGroup(current),
    }));
    setManualIds(new Set());
    setTargetLabel("농장 전체");
    await loadTargetPreview(farmWorkTargetSource());
  }

  /** A title made from the name of a group does not outlive the group. */
  function titleWithoutGroup(current: WorkOperationFormState) {
    return selectedWorkType &&
      targetLabel &&
      current.title === buildWorkTitle(selectedWorkType, targetLabel)
      ? buildWorkTitle(selectedWorkType, null)
      : current.title;
  }

  function confirmInboundTargets(selectedIds: Set<number>) {
    setIsDirty(true);
    setInboundRecordIds(selectedIds);
    setTargetSelectorOpen(false);
  }

  function confirmManualTargets(
    selectedIds: Set<number>,
    groupChoice: WorkTargetGroupChoice | null,
  ) {
    setIsDirty(true);
    setManualIds(selectedIds);
    setTargetLabel(groupChoice?.label ?? null);
    const targetSource = buildWorkTargetSourceFromGroupChoice(
      groupChoice,
      selectedIds,
    );
    if (!targetSource) return;
    setForm((current) => ({
      ...current,
      sourceScopeType: groupChoice?.type ?? "MANUAL_SELECTION",
      derivedGroupKey:
        groupChoice?.type === "DERIVED_GROUP"
          ? groupChoice.derivedGroupKey
          : "",
      collectionId:
        groupChoice?.type === "USER_COLLECTION"
          ? String(groupChoice.collectionId)
          : "",
      title:
        groupChoice && selectedWorkType
          ? buildWorkTitle(selectedWorkType, groupChoice.label)
          : titleWithoutGroup(current),
    }));
    setTargetSelectorOpen(false);
    void loadTargetPreview(targetSource);
  }

  function toggleExcluded(id: number) {
    setIsDirty(true);
    setExcludedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function saveOperation() {
    if (!selectedWorkType || targetCount === 0) return;
    if (registrationMode === "RECORD") {
      if (workTypeDefinition.recordResult) {
        setRecordResultOpen(true);
        return;
      }
      await runSave(async () => {
        const key = recordKeys.get();
        const result = await createCompletedWorkOperation(
          buildCompletedRecordPayload(form, recordTargetIds, selectedWorkType),
          key,
          selectedWorkType.name,
          form.title,
        );
        recordKeys.complete(key);
        return result;
      }, "작업 기록을 저장하지 못했습니다.");
      return;
    }
    if (isInboundPotting) {
      await runSave(
        () =>
          createInboundPottingPlansBatch({
            title: form.title.trim(),
            plannedStartDate: form.plannedStartDate,
            plannedEndDate: form.plannedEndDate || null,
            inboundRecordIds: inboundTargets.map((target) => target.id),
            worker: form.worker.trim() || null,
            memo: form.memo.trim() || null,
          }),
        "작업을 저장하지 못했습니다.",
      );
      return;
    }
    if (!targetPreview) return;
    const targetSource = buildWorkTargetSourceFromForm(form, manualIds);
    if (!targetSource) return;
    await runSave(async () => {
      const key = planKeys.get();
      const result = await createWorkOperationsBatch(
        {
          ...targetSource,
          workTypeId: selectedWorkType.id,
          title: form.title.trim(),
          plannedStartDate: form.plannedStartDate,
          plannedEndDate: form.plannedEndDate || null,
          details: getVisibleWorkDetails(form, selectedWorkType),
          worker: form.worker.trim() || null,
          memo: form.memo.trim() || null,
          excludedOrchidGroupIds: targetPreview.targets.flatMap((target) =>
            target.orchidGroupId != null &&
            excludedIds.has(target.orchidGroupId)
              ? [target.orchidGroupId]
              : [],
          ),
        },
        key,
      );
      planKeys.complete(key);
      return result;
    }, "작업을 저장하지 못했습니다.");
  }

  /** The targets before these are gone at once, so that they are never taken for the new ones. */
  async function loadTargetPreview(payload: WorkTargetPreviewPayload) {
    const request = ++targetRequest.current;
    setPreview(null);
    setExcludedIds(new Set());
    setTargetsLoading(true);
    setErrorMessage(null);
    try {
      const loaded = await previewWorkOperationTargets(payload);
      if (request === targetRequest.current) setPreview(loaded);
    } catch (error) {
      if (request === targetRequest.current)
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "작업 대상을 불러오지 못했습니다.",
        );
    } finally {
      if (request === targetRequest.current) setTargetsLoading(false);
    }
  }

  async function runSave(
    save: () => Promise<unknown>,
    fallbackMessage: string,
  ) {
    setSaving(true);
    setErrorMessage(null);
    try {
      await save();
      onSaved?.();
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : fallbackMessage);
    } finally {
      setSaving(false);
    }
  }

  return {
    autoSplitWorkCount: countAutoSplitWorks(
      isInboundPotting ? inboundTargets : includedTargets,
      selectedWorkType,
    ),
    closeRecordResult: () => setRecordResultOpen(false),
    closeTargetSelector: () => setTargetSelectorOpen(false),
    confirmInboundTargets,
    confirmManualTargets,
    errorMessage,
    excludedIds,
    farmNotAllowed,
    form,
    inboundCandidates: inboundQuery.data ?? [],
    inboundRecordIds,
    inboundTargets,
    includedTargets,
    isDirty,
    isInboundPotting,
    isStructureChange,
    manualIds,
    openTargetSelector: () => setTargetSelectorOpen(true),
    orchidGroups,
    preview: targetPreview,
    recordResultKind: workTypeDefinition.recordResult,
    recordResultOpen,
    recordSaved: () => {
      onSaved?.();
      onClose();
    },
    recordTargetIds,
    registrationMode,
    /** Loads the targets again after they could not be loaded. Null when there is nothing to load. */
    retryTargets: isInboundPotting
      ? inboundQuery.isError
        ? () => void inboundQuery.refetch()
        : null
      : !farmNotAllowed &&
          !preview &&
          buildWorkTargetSourceFromForm(form, manualIds)
        ? () => void loadPreview()
        : null,
    saveOperation,
    saveUnavailableReason,
    saving,
    schedulableWorkTypes,
    selectFarmTarget,
    selectWorkType,
    selectedWorkType,
    setRegistrationMode,
    targetCount,
    targetLabel: isInboundPotting || farmNotAllowed ? null : targetLabel,
    targetLocked,
    targetQuantity,
    targetSelectorOpen,
    targetsError: isInboundPotting
      ? (inboundQuery.error?.message ?? null)
      : null,
    targetsLoading: isInboundPotting ? inboundQuery.isFetching : targetsLoading,
    toggleExcluded,
    updateForm,
  };
}

export type WorkRegistration = ReturnType<typeof useWorkOperationRegistration>;

/** What is typed in, apart from the work type and the targets. */
type WorkFormField = Exclude<
  keyof WorkOperationFormState,
  "workTypeId" | "sourceScopeType" | "derivedGroupKey" | "collectionId"
>;

function isGroupScope(scope: WorkOperationFormState["sourceScopeType"]) {
  return scope === "DERIVED_GROUP" || scope === "USER_COLLECTION";
}
