"use client";

import { WorkOperationRegistrationDialog } from "@/features/work-record";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import type { OrchidManagementMapProps } from "../model/types";
import BedNavigationToolbar from "./components/BedNavigationToolbar";
import BulkOrchidGroupCorrectionPanel from "./components/BulkOrchidGroupCorrectionPanel";
import ContinuousBedMap from "./components/ContinuousBedMap";
import WorkOperationCorrectionForm from "./components/WorkOperationCorrectionForm";
import OrchidSelectionPanel from "./components/OrchidSelectionPanel";
import OrchidGroupStockCountDialog from "./components/OrchidGroupStockCountDialog";
import SelectedOrchidGroupsInfo from "./components/SelectedOrchidGroupsInfo";
import SelectedZoneInfo from "./components/SelectedZoneInfo";
import { MobileOrchidManagement } from "./mobile/MobileOrchidManagement";
import {
  useOrchidManagementScreen,
  type OrchidManagementScreen,
} from "./useOrchidManagementScreen";

export function OrchidManagementMap(props: OrchidManagementMapProps) {
  // The state lives here so selection survives a tablet rotating across the phone breakpoint.
  const screen = useOrchidManagementScreen(props);
  const mobile = useMobileLayout();
  return (
    <>
      {screen.workRegistrationPreset ? (
        <WorkOperationRegistrationDialog
          presetOrchidGroupIds={screen.workRegistrationPreset.orchidGroupIds}
          presetWorkTypeCode={screen.workRegistrationPreset.workTypeCode}
          onClose={() => screen.setWorkRegistrationPreset(null)}
          onSaved={screen.refreshAfterWork}
        />
      ) : null}
      {screen.reconciliationGroup ? (
        <OrchidGroupStockCountDialog
          orchidGroup={screen.reconciliationGroup}
          onClose={() => screen.setReconciliationGroup(null)}
          onSaved={screen.refreshAfterWork}
        />
      ) : null}
      {mobile === null ? null : mobile ? (
        <MobileOrchidManagement screen={screen} />
      ) : (
        <DesktopOrchidManagement screen={screen} />
      )}
    </>
  );
}

function DesktopOrchidManagement({
  screen,
}: {
  screen: OrchidManagementScreen;
}) {
  const {
    bedViewport,
    currentBedOrder,
    scopedHouse,
    orchidManagement,
    multiSelection,
    historyHouse,
    showScale,
    setShowScale,
    actualPlacement,
    setActualPlacement,
    correctionOperationId,
    setCorrectionOperationId,
    showBulkCorrection,
    setShowBulkCorrection,
    setReconciliationGroup,
    searchGroupOrchidGroupIds,
    setSearchGroupOrchidGroupIds,
    distinguishVarietyColors,
    mapCellRangePick,
    toggleVarietyColors,
    openWorkRegistration,
    startMapCellRangePick,
    syncMapCellRangePick,
    clearMapCellRangePick,
    handleSelectOrchidGroup,
    pickMapCellRange,
  } = screen;

  return (
    <div className="grid h-full min-h-0 gap-4 lg:grid-cols-[minmax(0,1fr)_clamp(280px,28%,440px)]">
      <section className="flex h-full min-h-0 flex-col gap-3">
        <BedNavigationToolbar
          createActive={
            orchidManagement.mutationMode === "CREATE" &&
            !orchidManagement.pasteSourceOrchidGroup
          }
          distinguishVarietyColors={distinguishVarietyColors}
          actualPlacement={actualPlacement}
          houses={bedViewport.bedOrder}
          startHouseId={currentBedOrder?.houseId ?? null}
          visibleBedCount={bedViewport.visibleBedCount}
          hasPreviousHouse={bedViewport.hasPreviousHouse}
          hasNextHouse={bedViewport.hasNextHouse}
          showScale={showScale}
          onToggleVarietyColors={toggleVarietyColors}
          onToggleActualPlacement={() =>
            setActualPlacement((current) => !current)
          }
          onToggleScale={() => setShowScale((current) => !current)}
          onOpenCreate={() => {
            clearMapCellRangePick();
            orchidManagement.actions.openCreate();
          }}
          onPrevious={bedViewport.actions.previousHouse}
          onNext={bedViewport.actions.nextHouse}
          onGoToHouse={screen.goToHouse}
          onVisibleBedCountChange={bedViewport.actions.setVisibleBedCount}
        />
        <div className="min-h-0 flex-1">
          <ContinuousBedMap
            bedOrder={bedViewport.bedOrder}
            bedsById={bedViewport.bedsById}
            startBedIndex={bedViewport.startBedIndex}
            visibleBedCount={bedViewport.visibleBedCount}
            distinguishVarietyColors={distinguishVarietyColors}
            actualPlacement={actualPlacement}
            filteredOrchidGroupIds={
              searchGroupOrchidGroupIds ??
              orchidManagement.filteredOrchidGroupIds
            }
            multiSelectEnabled={multiSelection.enabled}
            selectedOrchidGroupIds={multiSelection.selectedIds}
            selection={orchidManagement.selection}
            showScale={showScale}
            cellRangePick={mapCellRangePick}
            onStartBedIndexChange={bedViewport.actions.setStartIndex}
            onPickCellRange={pickMapCellRange}
            onSelectBedZone={(bedZoneId) => {
              clearMapCellRangePick();
              orchidManagement.actions.selectBedZone(bedZoneId);
            }}
            onSelectPhysicalBed={(physicalBedId) => {
              clearMapCellRangePick();
              orchidManagement.actions.selectPhysicalBed(physicalBedId);
            }}
            onSelectOrchidGroup={handleSelectOrchidGroup}
          />
        </div>
        {multiSelection.enabled ? (
          <SelectedOrchidGroupsInfo
            orchidGroups={multiSelection.selectedOrchidGroups}
            onBulkCorrection={() => setShowBulkCorrection(true)}
            onCreateMovement={() =>
              openWorkRegistration(
                multiSelection.selectedOrchidGroups.map(
                  (orchidGroup) => orchidGroup.id,
                ),
                "MOVEMENT",
              )
            }
            onCreateWork={() =>
              openWorkRegistration(
                multiSelection.selectedOrchidGroups.map(
                  (orchidGroup) => orchidGroup.id,
                ),
              )
            }
            onRemove={multiSelection.toggleOrchidGroup}
          />
        ) : (
          <SelectedZoneInfo
            house={historyHouse}
            selectedBedZone={orchidManagement.selectedBedZone}
            selectedOrchidGroup={orchidManagement.selectedOrchidGroup}
            selectedPhysicalBed={orchidManagement.selectedPhysicalBed}
            selection={orchidManagement.selection}
            workRecordSummary={orchidManagement.workRecordSummary}
            workRecordSummaryLoading={orchidManagement.workRecordSummaryLoading}
            orchidGroupHistory={orchidManagement.orchidGroupHistory}
            orchidGroupHistoryLoading={
              orchidManagement.orchidGroupHistoryLoading
            }
            orchidGroupHistoryPage={orchidManagement.orchidGroupHistoryPage}
            orchidGroupHistoryPageLoading={
              orchidManagement.orchidGroupHistoryPageLoading
            }
            orchidGroupLineage={orchidManagement.orchidGroupLineage}
            orchidGroupLineageLoading={
              orchidManagement.orchidGroupLineageLoading
            }
            onOrchidGroupHistoryPageChange={
              orchidManagement.actions.loadOrchidGroupHistoryPage
            }
            onOpenCorrection={(workOperationId) => {
              if (!orchidManagement.selectedOrchidGroup) return;
              clearMapCellRangePick();
              setCorrectionOperationId(workOperationId);
            }}
          />
        )}
        {/* <BedPrecisionSettings zone={orchidManagement.resolvedZone} /> 26.07.11 비활성화*/}
      </section>
      <div className="flex h-full min-h-0 flex-col gap-3">
        {showBulkCorrection &&
        multiSelection.enabled &&
        multiSelection.selectedOrchidGroups.length > 0 ? (
          <BulkOrchidGroupCorrectionPanel
            key={multiSelection.selectedOrchidGroups
              .map((orchidGroup) => orchidGroup.id)
              .join("-")}
            errorMessage={orchidManagement.errorMessage}
            orchidGroups={multiSelection.selectedOrchidGroups}
            saving={orchidManagement.saving}
            onCancel={() => setShowBulkCorrection(false)}
            onSubmit={async (items) => {
              const saved = await orchidManagement.actions.editBatch(items);
              if (saved) setShowBulkCorrection(false);
              return saved;
            }}
          />
        ) : correctionOperationId && orchidManagement.selectedOrchidGroup ? (
          <WorkOperationCorrectionForm
            key={`${correctionOperationId}-${orchidManagement.selectedOrchidGroup.id}`}
            originalWorkOperationId={correctionOperationId}
            orchidGroup={orchidManagement.selectedOrchidGroup}
            onClose={() => setCorrectionOperationId(null)}
          />
        ) : (
          <OrchidSelectionPanel
            copiedOrchidGroup={orchidManagement.copiedOrchidGroup}
            errorMessage={orchidManagement.errorMessage}
            hasActiveSearch={orchidManagement.hasActiveSearch}
            house={scopedHouse}
            listSelection={orchidManagement.listSelection}
            mutationMode={orchidManagement.mutationMode}
            pasteSourceOrchidGroup={orchidManagement.pasteSourceOrchidGroup}
            resolvedZone={orchidManagement.resolvedZone}
            saving={orchidManagement.saving}
            selectedOrchidGroup={orchidManagement.selectedOrchidGroup}
            searchFilters={orchidManagement.searchFilters}
            searchLoading={orchidManagement.searchLoading}
            searchResults={orchidManagement.searchResults}
            mapCellRangePick={mapCellRangePick}
            multiSelectEnabled={multiSelection.enabled}
            selectedOrchidGroupIds={multiSelection.selectedIds}
            onCancelMutation={() => {
              clearMapCellRangePick();
              orchidManagement.actions.cancelMutation();
            }}
            onClearCopiedOrchidGroup={() => {
              clearMapCellRangePick();
              orchidManagement.actions.clearCopiedOrchidGroup();
            }}
            onCopyOrchidGroup={orchidManagement.actions.copyOrchidGroup}
            onCreate={async (payload) => {
              await orchidManagement.actions.create(payload);
              clearMapCellRangePick();
            }}
            onDelete={async (orchidGroupId) => {
              await orchidManagement.actions.delete(orchidGroupId);
              clearMapCellRangePick();
            }}
            onEdit={async (payload) => {
              await orchidManagement.actions.edit(payload);
              clearMapCellRangePick();
            }}
            onOpenEdit={(orchidGroupId) => {
              clearMapCellRangePick();
              orchidManagement.actions.selectOrchidGroupForEdit(orchidGroupId);
            }}
            onOpenMovementRecord={() => {
              const orchidGroupId = orchidManagement.selectedOrchidGroup?.id;
              if (orchidGroupId) {
                openWorkRegistration([orchidGroupId], "MOVEMENT");
              }
            }}
            onOpenReconciliation={() => {
              const orchidGroup = orchidManagement.selectedOrchidGroup;
              if (orchidGroup) setReconciliationGroup(orchidGroup);
            }}
            onOpenPaste={() => {
              clearMapCellRangePick();
              orchidManagement.actions.openPaste();
            }}
            onOpenWorkRecord={() => {
              const orchidGroupId = orchidManagement.selectedOrchidGroup?.id;
              if (orchidGroupId) openWorkRegistration([orchidGroupId]);
            }}
            onSelectOrchidGroup={(orchidGroupId) => {
              clearMapCellRangePick();
              if (multiSelection.enabled) {
                multiSelection.toggleOrchidGroup(orchidGroupId);
                return;
              }
              orchidManagement.actions.selectOrchidGroup(orchidGroupId);
            }}
            onSelectSearchResult={screen.selectSearchResult}
            onSearchGroupSelectionChange={(orchidGroupIds) =>
              setSearchGroupOrchidGroupIds(
                orchidGroupIds ? new Set(orchidGroupIds) : null,
              )
            }
            onStartMapCellRangePick={startMapCellRangePick}
            onSyncMapCellRangePick={syncMapCellRangePick}
            onToggleMultiSelect={() => {
              clearMapCellRangePick();
              setShowBulkCorrection(false);
              orchidManagement.actions.cancelMutation();
              multiSelection.toggleEnabled();
            }}
            onUpdateSearchFilter={orchidManagement.actions.updateSearchFilter}
          />
        )}
      </div>
    </div>
  );
}
