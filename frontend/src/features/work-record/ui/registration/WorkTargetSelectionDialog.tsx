"use client";
import { useState } from "react";
import { useQuery, useQueries, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LoaderCircle } from "lucide-react";
import type { House, OrchidGroup } from "@/entities/farm/types";
import {
  FarmGroupSelectionDialog,
  type FarmSelectionContext,
} from "@/entities/farm/ui/FarmGroupSelectionDialog";
import { SelectionCheckbox } from "@/entities/farm/ui/FarmSelectionBedCarousel";
import { selectionStateByIds } from "@/entities/farm/ui/farmSelectionTree";
import {
  getDerivedWorkTargetMembers,
  getWorkTargetGroupOptions,
} from "../../api/workRecordApi";
import type {
  WorkDerivedGroupOption,
  WorkTargetGroupChoice,
} from "../../model/types";

import { workRecordQueryKeys } from "@/features/work-record/model/workRecordQueryKeys";
import { cn } from "@/shared/lib/cn";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";

export function WorkTargetSelectionDialog({
  groups,
  houses,
  initialSelectedIds,
  onClose,
  onConfirm,
}: {
  groups: OrchidGroup[];
  houses: House[];
  initialSelectedIds: Set<number>;
  onClose: () => void;
  onConfirm: (ids: Set<number>, choice: WorkTargetGroupChoice | null) => void;
}) {
  const [choice, setChoice] = useState<WorkTargetGroupChoice | null>(null);
  return (
    <FarmGroupSelectionDialog
      groups={groups}
      houses={houses}
      initialSelectedIds={initialSelectedIds}
      title="작업 대상 선택"
      phoneBack="작업 등록"
      description="위치, 자동 그룹, 사용자 그룹을 함께 사용해 대상을 선택할 수 있습니다."
      onClose={onClose}
      onManualSelection={() => setChoice(null)}
      onConfirm={(ids) =>
        onConfirm(
          ids,
          choice &&
            ids.size === choice.memberIds.length &&
            choice.memberIds.every((id) => ids.has(id))
            ? choice
            : null,
        )
      }
      renderQuickSelection={(context) => (
        <WorkGroupSuggestions {...context} setSelectedGroupChoice={setChoice} />
      )}
    />
  );
}

function WorkGroupSuggestions({
  keyword,
  setKeyword,
  selectedIds,
  selectableIds,
  toggleIds,
  setSelectedGroupChoice,
}: FarmSelectionContext & {
  setSelectedGroupChoice: (choice: WorkTargetGroupChoice | null) => void;
}) {
  const [quickSelectionOpen, setQuickSelectionOpen] = useState(true);
  const cache = useQueryClient();
  const options = useQuery({
    queryKey: workRecordQueryKeys.targets.groupOptions,
    queryFn: ({ signal }) => getWorkTargetGroupOptions(signal),
  });
  const derivedGroups = options.data?.derivedGroups ?? [];
  const collections = options.data?.collections ?? [];
  const loadingGroups = options.isPending;
  const [loadedKeys, setLoadedKeys] = useState<string[]>([]);
  const members = useQueries({
    queries: loadedKeys.map((key) => ({
      queryKey: workRecordQueryKeys.targets.derivedMembers(key),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getDerivedWorkTargetMembers(key, signal),
    })),
  });
  const derivedMemberIds = new Map(
    loadedKeys.flatMap((key, index) => {
      const data = members[index]?.data;
      return data ? [[key, data.map((group) => group.id)] as const] : [];
    }),
  );
  const [loadingGroupKey, setLoadingGroupKey] = useState<string | null>(null);
  const [groupError, setGroupError] = useState<string | null>(null);
  const normalizedKeyword = keyword.trim().toLocaleLowerCase("ko");
  const visibleDerivedGroups = normalizedKeyword
    ? derivedGroups
        .filter((group) =>
          `${group.varietyName} ${group.ageYear ?? ""} ${group.potSize ?? ""}`
            .toLocaleLowerCase("ko")
            .includes(normalizedKeyword),
        )
        .slice(0, 8)
    : derivedGroups
        .filter((group) => derivedMemberIds.has(group.groupKey))
        .slice(0, 8);
  const visibleCollections = normalizedKeyword
    ? collections
        .filter((collection) =>
          collection.name.toLocaleLowerCase("ko").includes(normalizedKeyword),
        )
        .slice(0, 8)
    : [];

  async function toggleDerivedGroup(group: WorkDerivedGroupOption) {
    if (loadingGroupKey) return;
    const cachedIds = derivedMemberIds.get(group.groupKey);
    if (cachedIds) {
      const availableIds = cachedIds.filter((id) => selectableIds.has(id));
      const selecting = availableIds.some((id) => !selectedIds.has(id));
      toggleIds(cachedIds);
      setSelectedGroupChoice(
        selecting
          ? {
              type: "DERIVED_GROUP",
              derivedGroupKey: group.groupKey,
              label: group.varietyName,
              memberIds: availableIds,
            }
          : null,
      );
      setKeyword("");
      return;
    }
    setLoadingGroupKey(group.groupKey);
    setGroupError(null);
    try {
      const members = await cache.fetchQuery({
        queryKey: workRecordQueryKeys.targets.derivedMembers(group.groupKey),
        queryFn: ({ signal }) =>
          getDerivedWorkTargetMembers(group.groupKey, signal),
      });
      const memberIds = members.map((member) => member.id);
      setLoadedKeys((current) =>
        current.includes(group.groupKey)
          ? current
          : [...current, group.groupKey],
      );
      toggleIds(memberIds);
      setSelectedGroupChoice({
        type: "DERIVED_GROUP",
        derivedGroupKey: group.groupKey,
        label: group.varietyName,
        memberIds: memberIds.filter((id) => selectableIds.has(id)),
      });
      setKeyword("");
    } catch (error) {
      setGroupError(
        error instanceof Error
          ? error.message
          : "자동 그룹 대상을 불러오지 못했습니다.",
      );
    } finally {
      setLoadingGroupKey(null);
    }
  }

  return (
    <>
      {loadingGroups ||
      visibleCollections.length > 0 ||
      visibleDerivedGroups.length > 0 ? (
        <div className="flex min-h-8 items-center gap-3 max-lg:flex-wrap">
          {normalizedKeyword ? (
            <span className="shrink-0 text-meta text-muted-foreground">
              검색된 그룹
            </span>
          ) : (
            <Button
              variant="outline"
              type="button"
              className="shrink-0"
              aria-expanded={quickSelectionOpen}
              onClick={() => setQuickSelectionOpen((current) => !current)}
            >
              빠른 선택
              <ChevronDown
                className={cn(
                  "size-4 transition-transform",
                  !quickSelectionOpen && "-rotate-90",
                )}
                aria-hidden="true"
              />
            </Button>
          )}
          {loadingGroups ? (
            <LoaderCircle className="size-4 shrink-0 animate-spin text-primary" />
          ) : null}
          {normalizedKeyword || quickSelectionOpen ? (
            <div className="table-scroll flex min-w-0 gap-5 overflow-x-auto">
              {visibleCollections.map((collection) => {
                const memberIds = collection.members
                  .map((member) => member.orchidGroupId)
                  .filter((id) => selectableIds.has(id));
                return (
                  <label
                    className="flex h-8 shrink-0 cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-foreground max-lg:h-11"
                    key={`collection-${collection.id}`}
                  >
                    <SelectionCheckbox
                      label={`${collection.name} 사용자 그룹`}
                      {...selectionStateByIds(memberIds, selectedIds)}
                      disabled={memberIds.length === 0}
                      onChange={() => {
                        const selecting = memberIds.some(
                          (id) => !selectedIds.has(id),
                        );
                        toggleIds(memberIds);
                        setSelectedGroupChoice(
                          selecting
                            ? {
                                type: "USER_COLLECTION",
                                collectionId: collection.id,
                                label: collection.name,
                                memberIds,
                              }
                            : null,
                        );
                        setKeyword("");
                      }}
                    />
                    <span>{collection.name}</span>
                    <span className="text-meta text-muted-foreground">
                      사용자 그룹 · {memberIds.length}묶음
                    </span>
                  </label>
                );
              })}
              {visibleDerivedGroups.map((group) => {
                const memberIds = derivedMemberIds.get(group.groupKey);
                const state = memberIds
                  ? selectionStateByIds(
                      memberIds.filter((id) => selectableIds.has(id)),
                      selectedIds,
                    )
                  : { checked: false, indeterminate: false };
                return (
                  <label
                    className="flex h-8 shrink-0 cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-foreground max-lg:h-11"
                    key={`derived-${group.groupKey}`}
                  >
                    {loadingGroupKey === group.groupKey ? (
                      <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-primary" />
                    ) : (
                      <SelectionCheckbox
                        label={`${group.varietyName} 자동 그룹`}
                        {...state}
                        disabled={loadingGroupKey !== null}
                        onChange={() => void toggleDerivedGroup(group)}
                      />
                    )}
                    <span>{group.varietyName}</span>
                    <span className="text-meta text-muted-foreground">
                      자동 그룹 · {group.ageYear ?? "년생 미지정"}
                      {group.ageYear == null ? "" : "년생"} ·{" "}
                      {group.potSize ?? "화분 미지정"}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : options.isError ? null : (
        // Phones have no line kept for the groups.
        <p className="text-meta leading-8 text-muted-foreground max-lg:hidden">
          {normalizedKeyword
            ? "이름이 맞는 그룹이 없습니다."
            : "검색하면 이름이 맞는 자동 그룹과 사용자 그룹이 여기에 나옵니다."}
        </p>
      )}

      {groupError || options.isError ? (
        <InlineError>
          {groupError ?? "그룹 목록을 불러오지 못했습니다."}
        </InlineError>
      ) : null}
    </>
  );
}
