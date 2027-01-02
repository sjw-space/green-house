"use client";

import { useEffect, useMemo, useState } from "react";
import type { BedZone, House, OrchidGroup } from "@/entities/farm/types";
import { formatPotSize } from "@/entities/farm/potSizes";
import { Search } from "lucide-react";
import { RelatedGroupButton } from "@/entities/farm/ui/RelatedGroupButton";
import {
  getDerivedOrchidGroupMembers,
  getDerivedOrchidGroups,
  getOrchidGroupCollections,
  searchOrchidGroups,
} from "../../api/orchidManagementApi";
import { findBedZone } from "../../lib/orchidManagementUtils";
import type {
  MutationMode,
  MapCellRangePick,
  MutationPayload,
  DerivedOrchidGroup,
  OrchidManagementSearchState,
  OrchidGroupCollection,
  OrchidListSelection,
} from "../../model/types";
import { Button } from "@/shared/ui/primitives/button";
import { InlineError } from "@/shared/ui/InlineError";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { cn } from "@/shared/lib/cn";
import CopiedOrchidGroupPanel from "./CopiedOrchidGroupPanel";
import OrchidGroupList from "./OrchidGroupList";
import OrchidGroupMutationPanel from "./OrchidGroupMutationPanel";
import {
  formatDerivedSearchGroupLabel,
  matchesCurrentListSearch,
  matchesSearchText,
  sortOrchidGroupsByMapOrder,
  toSearchGroupMessage,
} from "./orchidSelectionPanelUtils";

// 구역·묶음 단위 실사 흐름으로 개편하기 전까지 진입점을 숨긴다.
const STOCK_COUNT_ENABLED = false;

export default function OrchidSelectionPanel({
  copiedOrchidGroup,
  errorMessage,
  hasActiveSearch,
  house,
  listSelection,
  mutationMode,
  pasteSourceOrchidGroup,
  resolvedZone,
  saving,
  selectedOrchidGroup,
  searchFilters,
  searchLoading,
  searchResults,
  mapCellRangePick,
  multiSelectEnabled,
  selectedOrchidGroupIds,
  onCancelMutation,
  onClearCopiedOrchidGroup,
  onCopyOrchidGroup,
  onCreate,
  onDelete,
  onEdit,
  onOpenEdit,
  onOpenMovementRecord,
  onOpenReconciliation,
  onOpenPaste,
  onOpenWorkRecord,
  onSelectOrchidGroup,
  onSelectSearchResult,
  onSearchGroupSelectionChange,
  onStartMapCellRangePick,
  onSyncMapCellRangePick,
  onToggleMultiSelect,
  onUpdateSearchFilter,
}: {
  copiedOrchidGroup: OrchidGroup | null;
  errorMessage: string | null;
  hasActiveSearch: boolean;
  house: House;
  listSelection: OrchidListSelection;
  mutationMode: MutationMode;
  pasteSourceOrchidGroup: OrchidGroup | null;
  resolvedZone: BedZone | null;
  saving: boolean;
  selectedOrchidGroup: OrchidGroup | null;
  searchFilters: OrchidManagementSearchState;
  searchLoading: boolean;
  searchResults: OrchidGroup[];
  mapCellRangePick: MapCellRangePick;
  multiSelectEnabled: boolean;
  selectedOrchidGroupIds: Set<number>;
  onCancelMutation: () => void;
  onClearCopiedOrchidGroup: () => void;
  onCopyOrchidGroup: (orchidGroupId: number) => void;
  onCreate: (payload: MutationPayload) => Promise<void>;
  onDelete: (orchidGroupId: number) => Promise<void>;
  onEdit: (payload: MutationPayload) => Promise<void>;
  onOpenEdit: (orchidGroupId: number) => void;
  onOpenMovementRecord: () => void;
  onOpenReconciliation: () => void;
  onOpenPaste: () => void;
  onOpenWorkRecord: () => void;
  onSelectOrchidGroup: (orchidGroupId: number) => void;
  onSelectSearchResult: (orchidGroup: OrchidGroup) => void;
  onSearchGroupSelectionChange: (orchidGroupIds: number[] | null) => void;
  onStartMapCellRangePick: (options: {
    endCell: string;
    excludeOrchidGroupId?: number | null;
    maxCell: number;
    startCell: string;
    targetBedZoneId: number | null;
  }) => void;
  onSyncMapCellRangePick: (options: {
    endCell: string;
    excludeOrchidGroupId?: number | null;
    maxCell: number;
    startCell: string;
    targetBedZoneId: number;
  }) => void;
  onToggleMultiSelect: () => void;
  onUpdateSearchFilter: <K extends keyof OrchidManagementSearchState>(
    field: K,
    value: OrchidManagementSearchState[K],
  ) => void;
}) {
  const [searchScope, setSearchScope] = useState<"CURRENT_LIST" | "FARM">(
    "CURRENT_LIST",
  );
  const [derivedSearchGroups, setDerivedSearchGroups] = useState<
    DerivedOrchidGroup[]
  >([]);
  const [userSearchGroups, setUserSearchGroups] = useState<
    OrchidGroupCollection[]
  >([]);
  const [searchGroupsLoading, setSearchGroupsLoading] = useState(true);
  const [searchGroupLoadingKey, setSearchGroupLoadingKey] = useState<
    string | null
  >(null);
  const [selectedSearchGroup, setSelectedSearchGroup] = useState<{
    key: string;
    label: string;
    members: OrchidGroup[];
    type: "DERIVED" | "COLLECTION";
  } | null>(null);
  const [allFarmOrchidGroups, setAllFarmOrchidGroups] = useState<
    OrchidGroup[] | null
  >(null);
  const [searchGroupError, setSearchGroupError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getDerivedOrchidGroups(), getOrchidGroupCollections()])
      .then(([derivedGroups, collections]) => {
        if (cancelled) return;
        setDerivedSearchGroups(derivedGroups);
        setUserSearchGroups(collections);
      })
      .catch((error: unknown) => {
        if (!cancelled) setSearchGroupError(toSearchGroupMessage(error));
      })
      .finally(() => {
        if (!cancelled) setSearchGroupsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);
  const listZone =
    listSelection.type === "BED_ZONE"
      ? (findBedZone(house, listSelection.bedZoneId)?.zone ?? null)
      : null;
  const listPhysicalBed =
    listSelection.type === "PHYSICAL_BED"
      ? (house.physicalBeds.find(
          (bed) => bed.id === listSelection.physicalBedId,
        ) ?? null)
      : null;
  const selectedHouse = listSelection.type === "HOUSE";
  const orchidGroups = useMemo(
    () =>
      listZone
        ? listZone.orchidGroups
        : listPhysicalBed
          ? listPhysicalBed.bedZones.flatMap((bedZone) => bedZone.orchidGroups)
          : selectedHouse
            ? house.physicalBeds.flatMap((bed) =>
                bed.bedZones.flatMap((bedZone) => bedZone.orchidGroups),
              )
            : [],
    [house.physicalBeds, listPhysicalBed, listZone, selectedHouse],
  );
  const sortedOrchidGroups = useMemo(
    () => sortOrchidGroupsByMapOrder(orchidGroups, house),
    [house, orchidGroups],
  );
  const allHouseOrchidGroups = house.physicalBeds.flatMap((bed) =>
    bed.bedZones.flatMap((bedZone) => bedZone.orchidGroups),
  );
  const selectedOrchidGroupOutsideViewport =
    selectedOrchidGroup != null &&
    !allHouseOrchidGroups.some(
      (orchidGroup) => orchidGroup.id === selectedOrchidGroup.id,
    );
  const currentListSearchResults = hasActiveSearch
    ? sortedOrchidGroups.filter((orchidGroup) =>
        matchesCurrentListSearch(orchidGroup, searchFilters),
      )
    : sortedOrchidGroups;
  const relatedDerivedGroups = useMemo(
    () =>
      hasActiveSearch
        ? derivedSearchGroups.filter((group) =>
            matchesSearchText(
              [
                group.varietyName,
                group.genus,
                group.ageYear == null ? "년생 미지정" : `${group.ageYear}년생`,
                formatPotSize(group.potSizeCode, group.potSize),
              ],
              searchFilters.keyword,
            ),
          )
        : [],
    [derivedSearchGroups, hasActiveSearch, searchFilters.keyword],
  );
  const relatedUserGroups = useMemo(
    () =>
      hasActiveSearch
        ? userSearchGroups.filter((group) =>
            matchesSearchText(
              [group.name, group.description, group.purpose],
              searchFilters.keyword,
            ),
          )
        : [],
    [hasActiveSearch, searchFilters.keyword, userSearchGroups],
  );
  const displayedOrchidGroups = selectedSearchGroup
    ? selectedSearchGroup.members
    : hasActiveSearch
      ? searchScope === "CURRENT_LIST"
        ? currentListSearchResults
        : searchResults
      : sortedOrchidGroups;
  const screenSearchResultCount = currentListSearchResults.length;
  const farmSearchResultCount = searchResults.length;
  const displayingFarmResults =
    selectedSearchGroup != null || searchScope === "FARM";
  const firstVisibleBed = house.physicalBeds[0];
  const lastVisibleBed = house.physicalBeds.at(-1);
  const visibleRangeLabel =
    firstVisibleBed && lastVisibleBed
      ? firstVisibleBed.houseId === lastVisibleBed.houseId
        ? `${firstVisibleBed.houseNumber}동`
        : `${firstVisibleBed.houseNumber}동 ${firstVisibleBed.number}다이 ~ ${lastVisibleBed.houseNumber}동 ${lastVisibleBed.number}다이`
      : "현재 화면";
  const listTitle = selectedSearchGroup
    ? `${
        selectedSearchGroup.type === "DERIVED" ? "자동 그룹" : "사용자 그룹"
      } · ${selectedSearchGroup.label}`
    : hasActiveSearch
      ? searchScope === "CURRENT_LIST"
        ? "화면 검색 결과"
        : "농장 전체 검색 결과"
      : listZone
        ? `${listZone.houseNumber}동 ${listZone.physicalBedNumber}다이 ${listZone.name} 난 묶음`
        : listPhysicalBed
          ? `${listPhysicalBed.houseNumber}동 ${listPhysicalBed.number}다이 난 묶음`
          : selectedHouse
            ? `${visibleRangeLabel} 난 묶음`
            : "난 묶음";
  const listTargetLabel = listZone
    ? "이 구역"
    : listPhysicalBed
      ? "이 다이"
      : selectedHouse
        ? visibleRangeLabel
        : "선택 대상";
  const hasListTarget = Boolean(listZone || listPhysicalBed || selectedHouse);
  const hideList = mutationMode === "CREATE" || mutationMode === "EDIT";

  function leaveSearchGroup() {
    setSelectedSearchGroup(null);
    onSearchGroupSelectionChange(null);
  }

  async function selectDerivedSearchGroup(group: DerivedOrchidGroup) {
    const key = `DERIVED:${group.groupKey}`;
    if (searchGroupLoadingKey) return;
    setSearchGroupLoadingKey(key);
    setSearchGroupError(null);
    try {
      const members = await getDerivedOrchidGroupMembers(group.groupKey);
      setSelectedSearchGroup({
        key,
        label: formatDerivedSearchGroupLabel(group),
        members,
        type: "DERIVED",
      });
      onSearchGroupSelectionChange(members.map((member) => member.id));
      if (members[0]) {
        onSelectSearchResult(members[0]);
      }
    } catch (error) {
      setSearchGroupError(toSearchGroupMessage(error));
    } finally {
      setSearchGroupLoadingKey(null);
    }
  }

  async function selectUserSearchGroup(group: OrchidGroupCollection) {
    const key = `COLLECTION:${group.id}`;
    if (searchGroupLoadingKey) return;
    setSearchGroupLoadingKey(key);
    setSearchGroupError(null);
    try {
      const farmOrchidGroups =
        allFarmOrchidGroups ??
        (await searchOrchidGroups({ keyword: "", status: "" }));
      if (!allFarmOrchidGroups) {
        setAllFarmOrchidGroups(farmOrchidGroups);
      }
      const memberIds = new Set(
        group.members.map((member) => member.orchidGroupId),
      );
      const members = farmOrchidGroups.filter((orchidGroup) =>
        memberIds.has(orchidGroup.id),
      );
      setSelectedSearchGroup({
        key,
        label: group.name,
        members,
        type: "COLLECTION",
      });
      onSearchGroupSelectionChange(members.map((member) => member.id));
      if (members[0]) {
        onSelectSearchResult(members[0]);
      }
    } catch (error) {
      setSearchGroupError(toSearchGroupMessage(error));
    } finally {
      setSearchGroupLoadingKey(null);
    }
  }

  const outsideViewportNote = selectedOrchidGroupOutsideViewport ? (
    <p className="shrink-0 rounded-sm border border-[#d9ae62] bg-warning-soft px-2.5 py-1.75 text-sm text-warning">
      선택한 난 묶음은 현재 화면 밖에 있습니다.
    </p>
  ) : null;

  if (hideList)
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {outsideViewportNote ? (
          <div className="px-4 pt-3">{outsideViewportNote}</div>
        ) : null}
        <OrchidGroupMutationPanel
          errorMessage={errorMessage}
          house={house}
          mode={mutationMode}
          mapCellRangePick={mapCellRangePick}
          pasteSourceOrchidGroup={pasteSourceOrchidGroup}
          resolvedZone={resolvedZone}
          saving={saving}
          selectedOrchidGroup={selectedOrchidGroup}
          onCancel={onCancelMutation}
          onCreate={onCreate}
          onEdit={onEdit}
          onStartMapCellRangePick={onStartMapCellRangePick}
          onSyncMapCellRangePick={onSyncMapCellRangePick}
        />
      </div>
    );

  return (
    <>
      <div className="flex shrink-0 flex-col gap-2 px-4 pb-2">
        <div className="flex h-12 items-center justify-between gap-3 pt-0.5">
          <h2 className="flex min-w-0 gap-1.5 text-base font-semibold text-foreground">
            <span className="truncate" title={listTitle}>
              {listTitle}
            </span>
            <span className="shrink-0 font-normal tabular-nums">
              {displayedOrchidGroups.length}개
            </span>
          </h2>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={multiSelectEnabled}
            className={cn(
              multiSelectEnabled && "bg-accent font-semibold hover:bg-accent",
            )}
            onClick={onToggleMultiSelect}
          >
            다중 선택
          </Button>
        </div>
        <div className="-mt-1 flex gap-2">
          <label className="relative min-w-0 flex-1">
            <input
              aria-label="난 묶음 검색"
              className="h-8 w-full rounded-sm border border-input bg-white pr-8 pl-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary"
              placeholder="난 묶음 검색"
              type="search"
              value={searchFilters.keyword}
              onChange={(event) => {
                leaveSearchGroup();
                onUpdateSearchFilter("keyword", event.target.value);
              }}
            />
            {searchFilters.keyword ? null : (
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-foreground-subtle"
              />
            )}
          </label>
          {hasActiveSearch ? (
            <SegmentedControl
              label="찾는 범위"
              value={selectedSearchGroup ? "GROUP" : searchScope}
              options={[
                {
                  value: "CURRENT_LIST",
                  label: "화면",
                  count: screenSearchResultCount,
                },
                { value: "FARM", label: "전체", count: farmSearchResultCount },
              ]}
              onChange={(scope: "CURRENT_LIST" | "FARM" | "GROUP") => {
                if (scope === "GROUP") return;
                leaveSearchGroup();
                setSearchScope(scope);
              }}
            />
          ) : null}
        </div>
        {hasActiveSearch &&
        (searchGroupsLoading ||
          relatedDerivedGroups.length > 0 ||
          relatedUserGroups.length > 0) ? (
          <section aria-label="관련 그룹">
            <h3 className="mb-1 text-meta text-label">관련 그룹</h3>
            {/* Three rows and a half: the cut one tells that there are more. */}
            <ul className="max-h-31.5 divide-y divide-border overflow-y-auto border border-border">
              {searchGroupsLoading ? (
                <li className="flex h-9 items-center px-2 text-sm text-label">
                  확인 중
                </li>
              ) : null}
              {relatedDerivedGroups.map((group) => (
                <li key={group.groupKey}>
                  <RelatedGroupButton
                    kind="DERIVED"
                    name={formatDerivedSearchGroupLabel(group)}
                    summary={`${group.orchidGroupCount}묶음 ${group.totalQuantity.toLocaleString("ko-KR")}분`}
                    pressed={
                      selectedSearchGroup?.key === `DERIVED:${group.groupKey}`
                    }
                    loading={
                      searchGroupLoadingKey === `DERIVED:${group.groupKey}`
                    }
                    disabled={searchGroupLoadingKey !== null}
                    onClick={() => void selectDerivedSearchGroup(group)}
                  />
                </li>
              ))}
              {relatedUserGroups.map((group) => (
                <li key={group.id}>
                  <RelatedGroupButton
                    kind="COLLECTION"
                    name={group.name}
                    summary={`${group.orchidGroupCount}묶음 ${group.totalQuantity.toLocaleString("ko-KR")}분`}
                    pressed={
                      selectedSearchGroup?.key === `COLLECTION:${group.id}`
                    }
                    loading={searchGroupLoadingKey === `COLLECTION:${group.id}`}
                    disabled={searchGroupLoadingKey !== null}
                    onClick={() => void selectUserSearchGroup(group)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {copiedOrchidGroup ? (
          <CopiedOrchidGroupPanel
            copiedOrchidGroup={copiedOrchidGroup}
            resolvedZone={resolvedZone}
            onClear={onClearCopiedOrchidGroup}
            onPaste={onOpenPaste}
          />
        ) : null}
        {outsideViewportNote}
        <InlineError className="px-2.5 py-1.75">
          {hasActiveSearch ? searchGroupError : null}
        </InlineError>
        <InlineError className="px-2.5 py-1.75">{errorMessage}</InlineError>
      </div>

      {hasListTarget || hasActiveSearch ? (
        <OrchidGroupList
          displayedOrchidGroups={displayedOrchidGroups}
          displayingFarmResults={displayingFarmResults}
          hasActiveSearch={hasActiveSearch}
          listTargetLabel={listTargetLabel}
          multiSelectEnabled={multiSelectEnabled}
          searchLoading={searchLoading}
          searchScope={searchScope}
          selectedOrchidGroupId={selectedOrchidGroup?.id ?? null}
          selectedOrchidGroupIds={selectedOrchidGroupIds}
          selectedSearchGroup={selectedSearchGroup != null}
          onSelect={onSelectOrchidGroup}
          onSelectSearchResult={onSelectSearchResult}
        />
      ) : (
        <p className="min-h-0 flex-1 px-4 py-8 text-center text-sm text-label">
          동, 다이, 구역을 선택하면 해당 범위의 난 묶음 목록을 볼 수 있습니다.
        </p>
      )}

      {multiSelectEnabled ? null : (
        <div
          role="group"
          aria-label="선택한 난 묶음 작업"
          className="flex min-h-12 shrink-0 flex-wrap items-center gap-1.5 border-t border-border px-4 py-1.75"
        >
          <Button
            variant="outline"
            size="sm"
            className="lg:px-2.5"
            disabled={!selectedOrchidGroup}
            onClick={onOpenWorkRecord}
          >
            작업 기록 추가
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="lg:px-2.5"
            disabled={!selectedOrchidGroup}
            onClick={onOpenMovementRecord}
          >
            자리 이동
          </Button>
          {STOCK_COUNT_ENABLED ? (
            <Button
              variant="outline"
              size="sm"
              className="lg:px-2.5"
              disabled={!selectedOrchidGroup}
              onClick={onOpenReconciliation}
            >
              실사 수량 조정
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            className="lg:px-2.5"
            disabled={!selectedOrchidGroup}
            onClick={() => {
              if (selectedOrchidGroup) onOpenEdit(selectedOrchidGroup.id);
            }}
          >
            보정
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="lg:px-2.5"
            disabled={!selectedOrchidGroup}
            onClick={() => {
              if (selectedOrchidGroup)
                onCopyOrchidGroup(selectedOrchidGroup.id);
            }}
          >
            복사
          </Button>
          <Button
            variant="destructive-outline"
            size="sm"
            className="lg:px-2.5"
            disabled={!selectedOrchidGroup || saving}
            onClick={() => {
              if (selectedOrchidGroup) void onDelete(selectedOrchidGroup.id);
            }}
          >
            삭제
          </Button>
        </div>
      )}
    </>
  );
}
