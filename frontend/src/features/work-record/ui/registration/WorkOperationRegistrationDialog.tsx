"use client";

import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import type { House, WorkTargetPreview, WorkType } from "@/entities/farm/types";
import { previewWorkOperationTargets } from "../../api/workRecordApi";
import {
  workHousesQueryOptions,
  workTypesQueryOptions,
} from "../../model/workRecordQueryOptions";
import { useWorkOperationRegistration } from "../../model/registration/useWorkOperationRegistration";
import { manualWorkTargetSource } from "../../model/workTargetSource";
import { WorkRecordResultDialog } from "./WorkRecordResultDialog";
import { InboundPottingTargetDialog } from "./InboundPottingTargetDialog";
import { WorkOperationFields } from "./WorkOperationFields";
import { WorkTargetSelectionDialog } from "./WorkTargetSelectionDialog";
import { WorkTargets } from "./WorkTargets";
import { WorkTypeList } from "./WorkTypeList";
import { workTargetAmount } from "../common/workOperationLabels";
import { SegmentedRadio } from "@/shared/ui/CardFields";
import { DialogFrame, DialogStatus } from "@/shared/ui/DialogFrame";
import { Button } from "@/shared/ui/primitives/button";
import { DISCARD_DRAFT_CONFIRM, useConfirm } from "@/shared/ui/ConfirmDialog";

import { workRecordQueryKeys } from "@/features/work-record/model/workRecordQueryKeys";

export function WorkOperationRegistrationDialog({
  presetOrchidGroupIds = [],
  presetWorkTypeCode,
  onClose,
  onSaved,
}: {
  presetOrchidGroupIds?: number[];
  presetWorkTypeCode?: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const housesQuery = useQuery(workHousesQueryOptions());
  const workTypesQuery = useQuery(workTypesQueryOptions());
  const presetPreviewQuery = useQuery({
    queryKey:
      workRecordQueryKeys.registration.presetTargets(presetOrchidGroupIds),
    queryFn: () =>
      previewWorkOperationTargets(manualWorkTargetSource(presetOrchidGroupIds)),
    enabled: presetOrchidGroupIds.length > 0,
  });
  const error =
    housesQuery.error ?? workTypesQuery.error ?? presetPreviewQuery.error;
  const presetPreviewLoading =
    presetOrchidGroupIds.length > 0 && presetPreviewQuery.data == null;

  if (
    housesQuery.data == null ||
    workTypesQuery.data == null ||
    presetPreviewLoading
  ) {
    return (
      <DialogStatus
        title="작업 등록"
        loading="작업 등록 정보를 불러오는 중입니다."
        error={
          error
            ? `작업 등록 정보를 불러오지 못했습니다. ${error.message}`
            : null
        }
        onClose={onClose}
        onRetry={() =>
          void Promise.all([
            housesQuery.refetch(),
            workTypesQuery.refetch(),
            ...(presetOrchidGroupIds.length > 0
              ? [presetPreviewQuery.refetch()]
              : []),
          ])
        }
      />
    );
  }

  return (
    <WorkOperationRegistrationContent
      houses={housesQuery.data}
      presetOrchidGroupIds={presetOrchidGroupIds}
      presetPreview={presetPreviewQuery.data ?? null}
      presetWorkTypeCode={presetWorkTypeCode}
      workTypes={workTypesQuery.data}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function WorkOperationRegistrationContent({
  houses,
  presetOrchidGroupIds,
  presetPreview,
  presetWorkTypeCode,
  workTypes,
  onClose,
  onSaved,
}: {
  houses: House[];
  presetOrchidGroupIds: number[];
  presetPreview: WorkTargetPreview | null;
  presetWorkTypeCode?: string;
  workTypes: WorkType[];
  onClose: () => void;
  onSaved?: () => void;
}) {
  const confirm = useConfirm();
  const registration = useWorkOperationRegistration({
    houses,
    onClose,
    onSaved,
    presetOrchidGroupIds,
    presetPreview,
    presetWorkTypeCode,
    workTypes,
  });
  const methodNoteId = useId();
  const { selectedWorkType } = registration;
  const plan = registration.registrationMode === "PLAN";
  const workName = `${selectedWorkType?.name ?? "작업"} ${plan ? "계획" : "기록"}`;
  const goesOn = !plan && registration.isStructureChange;
  const requestClose = async () => {
    if (!registration.isDirty || (await confirm(DISCARD_DRAFT_CONFIRM))) {
      onClose();
    }
  };

  return (
    <>
      <DialogFrame
        title="작업 등록"
        phoneBack="뒤로"
        width="h-[min(100dvh-2rem,45rem)] max-w-6xl"
        fill
        holdOpen={registration.isDirty}
        saving={registration.saving}
        error={registration.errorMessage ?? registration.targetsError}
        note={
          <span className="flex flex-wrap items-baseline gap-x-2 text-sm text-foreground tabular-nums">
            <strong className="font-semibold">{workName}</strong>
            {registration.targetCount ? (
              <span>{workTargetAmount(registration)}</span>
            ) : null}
            {registration.saveUnavailableReason ? (
              <span
                role="status"
                className="ml-auto pr-1.5 text-meta text-muted-foreground"
              >
                {registration.saveUnavailableReason}
              </span>
            ) : null}
          </span>
        }
        actions={
          <Button
            disabled={
              registration.saving || registration.saveUnavailableReason != null
            }
            onClick={() => void registration.saveOperation()}
          >
            {registration.saving
              ? "저장 중"
              : goesOn
                ? "다음: 결과 입력"
                : `${workName} 저장`}
          </Button>
        }
        onClose={() => void requestClose()}
      >
        <fieldset
          disabled={registration.saving}
          className="flex min-h-0 min-w-0 flex-1"
        >
          <WorkTypeList
            workTypes={registration.schedulableWorkTypes}
            selected={selectedWorkType}
            onSelect={registration.selectWorkType}
          />
          <div className="@container flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pt-3 pb-4 lg:px-5">
            <div className="mb-3 flex shrink-0 flex-wrap items-center gap-x-4">
              <SegmentedRadio
                label="등록 방법"
                describedBy={methodNoteId}
                value={registration.registrationMode}
                options={[
                  { value: "RECORD", label: "작업 기록" },
                  { value: "PLAN", label: "작업 계획" },
                ]}
                onChange={registration.setRegistrationMode}
              />
              <p
                id={methodNoteId}
                className="text-meta break-keep text-muted-foreground"
              >
                {plan
                  ? "앞으로 할 작업을 등록하고 진행 상태를 관리합니다."
                  : goesOn
                    ? "이미 끝난 작업입니다. 다음 단계에서 결과를 입력합니다."
                    : "이미 끝난 작업을 기록합니다."}
              </p>
            </div>
            {selectedWorkType ? (
              <WorkOperationFields
                registration={registration}
                workType={selectedWorkType}
              />
            ) : null}
            <WorkTargets registration={registration} />
          </div>
        </fieldset>
      </DialogFrame>

      {registration.targetSelectorOpen ? (
        registration.isInboundPotting ? (
          <InboundPottingTargetDialog
            candidates={registration.inboundCandidates}
            initialSelectedIds={registration.inboundRecordIds}
            onClose={registration.closeTargetSelector}
            onConfirm={registration.confirmInboundTargets}
          />
        ) : (
          <WorkTargetSelectionDialog
            groups={registration.orchidGroups}
            houses={houses}
            initialSelectedIds={registration.manualIds}
            onClose={registration.closeTargetSelector}
            onConfirm={registration.confirmManualTargets}
          />
        )
      ) : null}

      {registration.recordResultOpen &&
      registration.selectedWorkType &&
      registration.recordResultKind ? (
        <WorkRecordResultDialog
          candidates={registration.inboundCandidates}
          form={registration.form}
          houses={houses}
          inboundRecordIds={registration.inboundRecordIds}
          kind={registration.recordResultKind}
          orchidGroupIds={registration.recordTargetIds}
          orchidGroups={registration.orchidGroups}
          targets={registration.includedTargets}
          workType={registration.selectedWorkType}
          onClose={registration.closeRecordResult}
          onSaved={registration.recordSaved}
        />
      ) : null}
    </>
  );
}
