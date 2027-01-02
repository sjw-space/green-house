import { ORCHID_STATUS_TONES } from "@/entities/farm/orchidBlock";
import type {
  OrchidGroup,
  OrchidGroupStatusCategory,
} from "@/entities/farm/types";
import { OrchidGroupTable } from "@/entities/farm/ui/OrchidGroupTable";
import { StatusBadge } from "@/shared/ui/StatusBadge";

export default function OrchidGroupList({
  displayedOrchidGroups,
  displayingFarmResults,
  hasActiveSearch,
  listTargetLabel,
  multiSelectEnabled,
  searchLoading,
  searchScope,
  selectedOrchidGroupId,
  selectedOrchidGroupIds,
  selectedSearchGroup,
  onSelect,
  onSelectSearchResult,
}: {
  displayedOrchidGroups: OrchidGroup[];
  displayingFarmResults: boolean;
  hasActiveSearch: boolean;
  listTargetLabel: string;
  multiSelectEnabled: boolean;
  searchLoading: boolean;
  searchScope: "CURRENT_LIST" | "FARM";
  selectedOrchidGroupId: number | null;
  selectedOrchidGroupIds: Set<number>;
  selectedSearchGroup: boolean;
  /** In multi-selection it adds the group or takes it away. */
  onSelect: (orchidGroupId: number) => void;
  onSelectSearchResult: (orchidGroup: OrchidGroup) => void;
}) {
  const farmResults = hasActiveSearch && displayingFarmResults;
  const loading =
    hasActiveSearch &&
    !selectedSearchGroup &&
    searchScope === "FARM" &&
    searchLoading;

  return (
    <OrchidGroupTable
      label="난 묶음 목록"
      groups={loading ? [] : displayedOrchidGroups}
      detail={farmResults ? "PLACE" : "SPEC"}
      selectedIds={
        multiSelectEnabled
          ? selectedOrchidGroupIds
          : new Set(
              selectedOrchidGroupId == null ? [] : [selectedOrchidGroupId],
            )
      }
      scrollToId={selectedOrchidGroupId}
      empty={
        loading
          ? "전체 농장에서 검색 중입니다."
          : !hasActiveSearch
            ? `${listTargetLabel}에 등록된 난 묶음이 없습니다.`
            : selectedSearchGroup
              ? "선택한 그룹에 포함된 난 묶음이 없습니다."
              : searchScope === "CURRENT_LIST"
                ? "현재 목록에 검색 결과가 없습니다."
                : "전체 농장에 검색 결과가 없습니다."
      }
      onSelect={(orchidGroup) => {
        if (farmResults && !multiSelectEnabled)
          onSelectSearchResult(orchidGroup);
        else onSelect(orchidGroup.id);
      }}
    />
  );
}

export function OrchidStatusBadge({
  category,
  value,
}: {
  category: OrchidGroupStatusCategory;
  value: string;
}) {
  return (
    <StatusBadge tone={ORCHID_STATUS_TONES[category]}>{value}</StatusBadge>
  );
}

export function formatOrchidMeta(orchidGroup: OrchidGroup) {
  return [
    orchidGroup.potSize,
    orchidGroup.ageYear ? `${orchidGroup.ageYear}년생` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
