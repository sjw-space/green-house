"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { WorkType, WorkTypeTemplate } from "@/entities/farm/types";
import { invalidateWorkTypeReferences } from "@/features/work-record";
import {
  createSettingWorkType,
  getSettingWorkTypes,
  getWorkTypeMetadata,
  reorderSettingWorkTypes,
  updateSettingWorkType,
} from "../api/workTypeSettingsApi";
import { applyGeneralOrder, moveGeneralWorkType } from "../lib/workTypeGroups";
import { settingsQueryKeys } from "./settingsQueryKeys";

type WorkTypePatch = Partial<Pick<WorkType, "name" | "template" | "active">>;

const EMPTY_WORK_TYPES: WorkType[] = [];
const EMPTY_TEMPLATES: WorkTypeTemplate[] = [];

function refreshWorkTypes(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: settingsQueryKeys.workTypes.list }),
    invalidateWorkTypeReferences(client),
  ]);
}

/** Every work type, also those not in use. */
export function useSettingWorkTypes(enabled = true) {
  return useQuery({
    queryKey: settingsQueryKeys.workTypes.list,
    queryFn: getSettingWorkTypes,
    enabled,
  });
}

export type WorkTypeSettings = ReturnType<typeof useWorkTypeSettings>;

export function useWorkTypeSettings() {
  const client = useQueryClient();
  const workTypes = useSettingWorkTypes();
  const metadata = useQuery({
    queryKey: settingsQueryKeys.workTypes.metadata,
    queryFn: getWorkTypeMetadata,
  });

  const create = useMutation({
    mutationFn: (payload: { name: string; template: WorkTypeTemplate }) =>
      createSettingWorkType(payload),
    onSettled: () => refreshWorkTypes(client),
  });

  const update = useMutation({
    mutationFn: ({
      workType,
      patch,
    }: {
      workType: WorkType;
      patch: WorkTypePatch;
    }) =>
      updateSettingWorkType(workType, {
        name: patch.name ?? workType.name,
        template: patch.template ?? workType.template,
        active: patch.active ?? workType.active,
      }),
    onSuccess: (updated) => {
      client.setQueryData<WorkType[]>(
        settingsQueryKeys.workTypes.list,
        (current) =>
          current?.map((candidate) =>
            candidate.id === updated.id ? updated : candidate,
          ),
      );
    },
    onSettled: () => refreshWorkTypes(client),
  });

  const reorder = useMutation({
    mutationFn: (orderedGeneralIds: number[]) =>
      reorderSettingWorkTypes(orderedGeneralIds),
    onMutate: async (orderedGeneralIds) => {
      await client.cancelQueries({
        queryKey: settingsQueryKeys.workTypes.list,
      });
      client.setQueryData<WorkType[]>(
        settingsQueryKeys.workTypes.list,
        (current) =>
          current ? applyGeneralOrder(current, orderedGeneralIds) : current,
      );
    },
    onSuccess: (saved) => {
      client.setQueryData(settingsQueryKeys.workTypes.list, saved);
    },
    onSettled: () => refreshWorkTypes(client),
  });

  const list = workTypes.data ?? EMPTY_WORK_TYPES;

  function move(workType: WorkType, direction: -1 | 1) {
    const orderedGeneralIds = moveGeneralWorkType(list, workType.id, direction);
    if (orderedGeneralIds) reorder.mutate(orderedGeneralIds);
  }

  const mutationError = create.error ?? update.error ?? reorder.error;
  const error = mutationError ?? workTypes.error ?? metadata.error;

  return {
    workTypes: list,
    customTypeTemplates: metadata.data?.customTypeTemplates ?? EMPTY_TEMPLATES,
    loading: workTypes.isPending,
    saving: create.isPending || update.isPending || reorder.isPending,
    errorMessage: error
      ? error.message || "작업 유형을 저장하지 못했습니다."
      : null,
    createWorkType: create.mutateAsync,
    updateWorkType: (workType: WorkType, patch: WorkTypePatch) =>
      update.mutate({ workType, patch }),
    move,
  };
}
