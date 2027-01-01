"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { DetailEmpty } from "@/shared/ui/DetailCard";
import { TabError } from "@/shared/ui/TabLayout";
import type { WorkOperationActions } from "../../model/operation/useWorkOperationActions";
import { workHousesQueryOptions } from "../../model/workRecordQueryOptions";
import { deriveWorkTargetSelectionOptions } from "../../model/registration/workTargetSelectionOptions";
import { OperationResult } from "./WorkOperationResult";
import { WorkExecutionDialog } from "./WorkExecutionDialog";

export function WorkOperationDetailPanel({
  actions,
  emptyMessage,
}: {
  actions: WorkOperationActions;
  emptyMessage: string;
}) {
  const housesQuery = useQuery({
    ...workHousesQueryOptions(),
    enabled: actions.executionTarget != null,
  });
  const houses = useMemo(() => housesQuery.data ?? [], [housesQuery.data]);
  const targetOptions = useMemo(
    () => deriveWorkTargetSelectionOptions(houses),
    [houses],
  );

  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-col">
        <TabError
          message={
            housesQuery.error instanceof Error
              ? housesQuery.error.message
              : null
          }
        />
        {actions.selected ? (
          <OperationResult
            detailInitialTab={actions.detailInitialTab}
            detailSelectionKey={actions.detailSelectionKey}
            operation={actions.selected}
            loading={actions.loading || housesQuery.isFetching}
            onComplete={actions.complete}
            onOperationAction={actions.runOperationAction}
            onTargetAction={actions.runTargetAction}
            onUpdateTitle={actions.updateTitle}
            onExecuteTarget={actions.openExecution}
            onSelectOperation={actions.selectFromGraph}
            onSelectRelated={actions.select}
            onVoidSaved={actions.voidSaved}
          />
        ) : actions.detailLoading ? (
          <DetailEmpty>작업 상세를 불러오는 중입니다.</DetailEmpty>
        ) : (
          <DetailEmpty>{emptyMessage}</DetailEmpty>
        )}
      </div>

      {actions.selected &&
      actions.executionTarget &&
      housesQuery.data != null ? (
        <WorkExecutionDialog
          bedZones={targetOptions.bedZones}
          houses={houses}
          operation={actions.selected}
          orchidGroups={targetOptions.orchidGroups}
          source={
            actions.executionTarget.orchidGroupId == null
              ? null
              : (targetOptions.orchidGroups.find(
                  (group) =>
                    group.id === actions.executionTarget?.orchidGroupId,
                ) ?? null)
          }
          target={actions.executionTarget}
          onClose={actions.closeExecution}
          onSaved={actions.executionSaved}
        />
      ) : null}
    </>
  );
}
