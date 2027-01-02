"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { Page } from "@/shared/api/page";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DataTable, type DataTableToolbar } from "@/shared/ui/DataTable";
import { PhoneRow } from "@/shared/ui/PhoneRow";
import { DataTableCreateButton } from "@/shared/ui/DataTableCreateButton";
import {
  DetailActionButton,
  DetailCard,
  DetailField,
  DetailFields,
  DetailFooterMeta,
  DetailHeader,
  DetailStats,
} from "@/shared/ui/DetailCard";
import { TabSplit, TabStack } from "@/shared/ui/TabLayout";
import { pushMobileDetailPanel } from "@/shared/lib/mobileDetailPanel";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { MaterialEditDialog } from "../components/InventoryDialog";
import type { Material, MaterialPayload } from "../../model/types";
import { useConfirm } from "@/shared/ui/ConfirmDialog";
import { InlineError } from "@/shared/ui/InlineError";

export function MaterialView({
  toolbar,
  emptyAction,
  hasAppliedFilters = false,
  loading,
  pageData,
  selectedId,
  onSelect,
  onCreate,
  onUpdate,
  onDeactivate,
  onDelete,
  onPageChange,
  onPageSizeChange,
}: {
  toolbar: DataTableToolbar;
  emptyAction?: ReactNode;
  hasAppliedFilters?: boolean;
  loading: boolean;
  pageData: Page<Material>;
  selectedId: number;
  onSelect: (id: number) => void;
  onCreate: () => void;
  onUpdate: (materialId: number, payload: MaterialPayload) => Promise<void>;
  onDeactivate: (materialId: number) => Promise<void>;
  onDelete: (materialId: number) => Promise<void>;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const confirm = useConfirm();
  const selected =
    pageData.content.find((item) => item.id === selectedId) ??
    pageData.content[0];
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const columns = useMemo<ColumnDef<Material, unknown>[]>(
    () => [
      {
        accessorKey: "code",
        header: "자재코드",
        size: 88,
      },
      { accessorKey: "category", header: "종류", size: 56 },
      {
        accessorKey: "name",
        header: "자재명",
        size: 168,
        meta: { cellClassName: "font-semibold" },
      },
      { accessorKey: "manufacturer", header: "제조사", size: 112 },
      { accessorKey: "specification", header: "규격/용량", size: 96 },
      { accessorKey: "storageLocation", header: "보관 위치", size: 108 },
      {
        accessorKey: "status",
        header: "상태",
        cell: ({ row }) => (
          <StatusBadge
            tone={row.original.status === "ACTIVE" ? "green" : "gray"}
          >
            {row.original.status === "ACTIVE" ? "활성" : "비활성"}
          </StatusBadge>
        ),
        size: 58,
      },
      {
        accessorKey: "registeredAt",
        header: "등록일",
        cell: ({ row }) => formatShortDate(row.original.registeredAt),
        size: 74,
      },
    ],
    [],
  );
  return (
    <TabStack>
      <TabSplit
        columns="lg:grid-cols-[minmax(0,1.87fr)_minmax(22rem,1fr)]"
        flush
        mobileDetail
        resizeKey="inventory.material"
        selectionInUrl={false}
      >
        <DataTable
          toolbar={toolbar}
          emptyAction={emptyAction}
          hasAppliedFilters={hasAppliedFilters}
          actions={
            <DataTableCreateButton onClick={onCreate}>
              새 자재 등록
            </DataTableCreateButton>
          }
          columns={columns}
          data={pageData.content}
          emptyMessage="등록된 자재가 없습니다."
          filteredEmptyMessage="조건에 맞는 자재가 없습니다."
          getRowId={(row) => String(row.id)}
          isLoading={loading}
          pageIndex={pageData.page}
          pageSize={pageData.size}
          pageSizeOptions={[10, 20, 50]}
          selectedRowId={selected == null ? null : String(selected.id)}
          settingsKey="inventory.materials"
          pageList
          title="자재"
          totalLabel={`${pageData.totalElements.toLocaleString()}개`}
          totalPages={pageData.totalPages}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          onRowClick={(row) => {
            setEditing(false);
            onSelect(row.id);
            pushMobileDetailPanel();
          }}
          mobileCard={(row) => (
            <PhoneRow
              title={row.name}
              status={
                <StatusBadge tone={row.status === "ACTIVE" ? "green" : "gray"}>
                  {row.status === "ACTIVE" ? "활성" : "비활성"}
                </StatusBadge>
              }
              sub={[
                row.code,
                row.category,
                row.specification,
                row.storageLocation,
              ]
                .filter(Boolean)
                .join(" · ")}
              value={row.stockQuantity || null}
              muted={row.status !== "ACTIVE"}
            />
          )}
        />

        {selected ? (
          <DetailCard className="flex flex-col">
            <DetailHeader
              meta={[selected.code, selected.category]}
              title={selected.name}
              status={
                <StatusBadge
                  tone={selected.status === "ACTIVE" ? "green" : "gray"}
                >
                  {selected.status === "ACTIVE" ? "활성" : "비활성"}
                </StatusBadge>
              }
              summary={
                <DetailStats
                  items={[
                    {
                      label: "현재 수량",
                      value: selected.stockQuantity || "-",
                    },
                    {
                      label: "보관 위치",
                      value: selected.storageLocation || "-",
                    },
                  ]}
                />
              }
              primaryAction={
                <DetailActionButton onClick={() => setEditing(true)}>
                  수정
                </DetailActionButton>
              }
              actions={
                // 되돌릴 수 없는 작업은 뒤에 두어 폭이 좁으면 먼저 ⋯ 메뉴로 접힌다.
                <>
                  {selected.status === "ACTIVE" ? (
                    <DetailActionButton
                      tone="danger"
                      onClick={async () => {
                        if (
                          !(await confirm({
                            title: `${selected.name} 자재를 비활성화할까요?`,
                            confirmLabel: "비활성화",
                            tone: "destructive",
                          }))
                        ) {
                          return;
                        }
                        setActionError(null);
                        void onDeactivate(selected.id).catch((error: Error) => {
                          setActionError({
                            id: selected.id,
                            message: error.message,
                          });
                        });
                      }}
                    >
                      비활성화
                    </DetailActionButton>
                  ) : null}
                  <DetailActionButton
                    tone="danger"
                    onClick={async () => {
                      if (
                        !(await confirm({
                          title: "이 자재를 삭제할까요?",
                          confirmLabel: "삭제",
                          tone: "destructive",
                        }))
                      )
                        return;
                      setActionError(null);
                      void onDelete(selected.id).catch((error: Error) => {
                        setActionError({
                          id: selected.id,
                          message: error.message,
                        });
                      });
                    }}
                  >
                    삭제
                  </DetailActionButton>
                </>
              }
            />
            {actionError?.id === selected.id ? (
              <InlineError className="mx-(--pane-x) mt-2">
                {actionError.message}
              </InlineError>
            ) : null}
            <div data-detail-head>
              <DetailFields>
                <DetailField label="제조사" value={selected.manufacturer} />
                <DetailField label="규격/용량" value={selected.specification} />
                <DetailField
                  label="사용 방법"
                  value={selected.usage}
                  span="full"
                />
              </DetailFields>
            </div>
            <DetailFooterMeta
              items={[
                `등록 ${formatShortDate(selected.registeredAt)}`,
                `수정 ${formatShortDate(selected.updatedAt)}`,
              ]}
            />
            {editing ? (
              <MaterialEditDialog
                material={selected}
                onClose={() => setEditing(false)}
                onSubmit={async (values) => {
                  await onUpdate(selected.id, values);
                  setEditing(false);
                }}
              />
            ) : null}
          </DetailCard>
        ) : null}
      </TabSplit>
    </TabStack>
  );
}
