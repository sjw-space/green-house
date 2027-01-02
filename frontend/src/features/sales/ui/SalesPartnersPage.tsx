"use client";
import type { ReactNode, SubmitEvent } from "react";
import { useState } from "react";
import { FilterResetButton } from "@/shared/ui/FilterControls";
import { hasFilterConditions } from "@/shared/ui/listFilterBadges";
import { useDraftChanged, useEditBack } from "@/shared/ui/useEditBack";
import { useSearchParams } from "next/navigation";
import { TabError, TabLayout, TabSplit } from "@/shared/ui/TabLayout";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { pushMobileDetailPanel } from "@/shared/lib/mobileDetailPanel";
import { readBusinessPartnerRouteState } from "../lib/salesRouteParams";
import { useBusinessPartners } from "../model/useBusinessPartners";
import { BusinessPartnerCreateForm } from "./partners/BusinessPartnerCreateForm";
import {
  BusinessPartnerEditSection,
  PhoneEditButton,
  type BusinessPartnerDetailMode,
} from "./partners/BusinessPartnerEditSection";
import { BusinessPartnerFilters } from "./partners/BusinessPartnerFilters";
import { BusinessPartnerList } from "./partners/BusinessPartnerList";
import { PartnerPrintSettingsSection } from "./partners/PartnerPrintSettingsSection";
export function SalesPartnersPage() {
  const routeState = readBusinessPartnerRouteState(useSearchParams());
  const partners = useBusinessPartners({ routeState, urlSelection: false });
  const [showCreatePartner, setShowCreatePartner] = useState(false);
  const [partnerDetailMode, setPartnerDetailMode] =
    useState<BusinessPartnerDetailMode>("read");
  function changeDetailMode(mode: BusinessPartnerDetailMode) {
    setPartnerDetailMode(mode);
    if (mode === "read") partners.resetEditForm();
  }
  const phone = useMobileLayout() === true;
  const editingBasic = partnerDetailMode === "basic";
  useEditBack({
    editing: editingBasic,
    changed: useDraftChanged(editingBasic, partners.editForm),
    saving: partners.savingEdit,
    onDiscard: () => changeDetailMode("read"),
  });
  async function handleCreateBusinessPartner(
    event: SubmitEvent<HTMLFormElement>,
  ) {
    const created = await partners.handleCreate(event);
    if (created) {
      setShowCreatePartner(false);
    }
  }
  const toolbar = (columnSettings: ReactNode) => (
    <BusinessPartnerFilters
      loading={partners.loading}
      filters={partners.filters}
      appliedFilters={routeState.filters}
      columnSettings={columnSettings}
      onRemove={partners.removeFilters}
      onResetFilters={partners.resetPopupFilters}
      onChange={partners.updateFilter}
      onReset={partners.resetFilters}
      onSearch={partners.search}
    />
  );

  return (
    <main className="h-full min-h-0">
      <TabLayout>
        <TabError message={partners.errorMessage} />
        <TabSplit
          flush
          mobileDetail
          resizeKey="sales.partners"
          selectionInUrl={false}
          columns="lg:grid-cols-[35.5rem_minmax(0,1fr)]"
        >
          <BusinessPartnerList
            hasAppliedFilters={hasFilterConditions(routeState.filters)}
            toolbar={toolbar}
            emptyAction={
              partners.hasEmptyResult && !partners.errorMessage ? (
                <FilterResetButton
                  className="lg:mt-0"
                  label="전체 초기화"
                  onClick={partners.resetFilters}
                />
              ) : undefined
            }
            currentPage={partners.currentPage}
            loading={partners.loading}
            pageSize={partners.pageSize}
            partners={partners.partners}
            selectedBusinessPartnerId={partners.selectedPartnerId}
            totalPages={partners.totalPages}
            totalPartners={partners.totalElements}
            onSelectBusinessPartner={(partnerId) => {
              setShowCreatePartner(false);
              changeDetailMode("read");
              partners.selectPartner(partnerId);
              pushMobileDetailPanel();
            }}
            onCreateBusinessPartner={() => setShowCreatePartner(true)}
            onPageChange={partners.setPage}
            onPageSizeChange={partners.setPageSize}
          />
          <BusinessPartnerEditSection
            key={partners.selectedPartner?.id ?? "empty"}
            partner={partners.selectedPartner}
            form={partners.editForm}
            saving={partners.savingEdit}
            mode={partnerDetailMode}
            errorMessage={partners.errorMessage}
            onChange={partners.updateEditForm}
            onModeChange={changeDetailMode}
            onSubmit={partners.handleUpdate}
          >
            <PartnerPrintSettingsSection
              key={partners.selectedPartner?.id ?? "empty"}
              partner={partners.selectedPartner}
              embedded
              mode={partnerDetailMode === "print" ? "edit" : "read"}
              action={
                phone && partnerDetailMode === "read" ? (
                  <PhoneEditButton
                    label="인쇄 설정 수정"
                    onClick={() => changeDetailMode("print")}
                  />
                ) : undefined
              }
              onSaved={() => changeDetailMode("read")}
              onCancel={() => changeDetailMode("read")}
            />
          </BusinessPartnerEditSection>
        </TabSplit>
        {showCreatePartner ? (
          <BusinessPartnerCreateForm
            form={partners.createForm}
            saving={partners.savingCreate}
            onChange={partners.updateCreateForm}
            onClose={() => setShowCreatePartner(false)}
            onDiscard={partners.resetCreateForm}
            onSubmit={handleCreateBusinessPartner}
          />
        ) : null}
      </TabLayout>
    </main>
  );
}
