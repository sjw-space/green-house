"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { Page } from "@/shared/api/page";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DataTable, type DataTableToolbar } from "@/shared/ui/DataTable";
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
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type { Variety, VarietyPayload } from "../../model/types";
import { DetailRow } from "../common/InventoryPrimitives";
import { ColorField } from "../common/ColorField";
import { PotSizeInput } from "../common/PotSizeInput";
import { Input } from "@/shared/ui/primitives/input";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { FormField } from "@/shared/ui/FormField";
import { Button } from "@/shared/ui/primitives/button";
import { useConfirm } from "@/shared/ui/ConfirmDialog";
import { InlineError } from "@/shared/ui/InlineError";

export function VarietyView({
  toolbar,
  emptyAction,
  hasAppliedFilters = false,
  loading,
  pageData,
  connectedGroups,
  selectedId,
  loadingGroups = false,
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
  pageData: Page<Variety>;
  connectedGroups: Variety["connectedGroups"];
  selectedId: number;
  loadingGroups?: boolean;
  onSelect: (id: number) => void;
  onCreate: () => void;
  onUpdate: (varietyId: number, payload: VarietyPayload) => Promise<void>;
  onDeactivate: (varietyId: number) => Promise<void>;
  onDelete: (varietyId: number) => Promise<void>;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const confirm = useConfirm();
  const selected =
    pageData.content.find((item) => item.id === selectedId) ??
    pageData.content[0];
  const connectedGroupCountLabel = loadingGroups
    ? selected?.connectedGroupCount
    : connectedGroups.length;
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const [form, setForm] = useState<VarietyPayload>({
    genus: selected?.genus ?? "",
    name: selected?.name ?? "",
    alias: selected?.alias ?? "",
    defaultPotSize: selected?.potSize ?? "",
    color: selected?.color ?? null,
    description: selected?.description ?? "",
    memo: selected?.memo ?? "",
  });
  const columns = useMemo<ColumnDef<Variety, unknown>[]>(
    () => [
      {
        accessorKey: "code",
        header: "품종코드",
        size: 110,
        meta: { cellClassName: "font-semibold text-[#16793a]" },
      },
      { accessorKey: "genus", header: "속", size: 120 },
      {
        accessorKey: "name",
        header: "품종명",
        size: 180,
        meta: { cellClassName: "font-semibold" },
      },
      { accessorKey: "potSize", header: "기본 화분", size: 100 },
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
        size: 90,
      },
      {
        accessorKey: "registeredAt",
        header: "등록일",
        cell: ({ row }) => formatShortDate(row.original.registeredAt),
        size: 100,
      },
    ],
    [],
  );

  return (
    <TabStack>
      <TabSplit
        columns="lg:grid-cols-[minmax(0,1.15fr)_minmax(25rem,1.5fr)]"
        gap="gap-3"
      >
        <DataTable
          toolbar={toolbar}
          emptyAction={emptyAction}
          hasAppliedFilters={hasAppliedFilters}
          actions={
            <DataTableCreateButton onClick={onCreate}>
              새 품종 등록
            </DataTableCreateButton>
          }
          columns={columns}
          data={pageData.content}
          emptyMessage="등록된 품종이 없습니다."
          filteredEmptyMessage="조건에 맞는 품종이 없습니다."
          getRowId={(row) => String(row.id)}
          isLoading={loading}
          pageIndex={pageData.page}
          pageSize={pageData.size}
          pageSizeOptions={[10, 20, 50]}
          selectedRowId={selected == null ? null : String(selected.id)}
          settingsKey="inventory.varieties"
          title="품종 목록"
          totalLabel={`총 ${pageData.totalElements.toLocaleString()}개`}
          totalPages={pageData.totalPages}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          onRowClick={(row) => {
            setEditing(false);
            onSelect(row.id);
          }}
        />

        {selected ? (
          <DetailCard>
            <DetailHeader
              meta={[selected.code, selected.genus, selected.potSize]}
              title={
                <span className="inline-flex items-center gap-2">
                  {selected.color ? (
                    <span
                      role="img"
                      aria-label={`품종 색상 ${selected.color}`}
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: selected.color }}
                    />
                  ) : null}
                  {selected.name}
                </span>
              }
              status={
                <StatusBadge
                  shape="pill"
                  tone={selected.status === "ACTIVE" ? "green" : "gray"}
                >
                  {selected.status === "ACTIVE" ? "활성" : "비활성"}
                </StatusBadge>
              }
              primaryAction={
                <DetailActionButton
                  icon={Pencil}
                  onClick={() => {
                    if (editing) {
                      setEditing(false);
                      return;
                    }

                    setForm({
                      genus: selected.genus,
                      name: selected.name,
                      alias: selected.alias,
                      defaultPotSize: selected.potSize,
                      color: selected.color,
                      description: selected.description,
                      memo: selected.memo,
                    });
                    setEditing(true);
                  }}
                >
                  {editing ? "취소" : "수정"}
                </DetailActionButton>
              }
              actions={
                <>
                  <DetailActionButton
                    icon={Trash2}
                    tone="danger"
                    onClick={async () => {
                      if (
                        !(await confirm({
                          title: "이 품종을 삭제할까요?",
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
                  {selected.status === "ACTIVE" ? (
                    <DetailActionButton
                      tone="danger"
                      onClick={async () => {
                        if (
                          !(await confirm({
                            title: `${selected.name} 품종을 비활성화할까요?`,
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
                </>
              }
              summary={
                <DetailStats
                  items={[
                    {
                      label: "판매 가능",
                      value: selected.saleableQuantity.toLocaleString(),
                      unit: "분",
                      sub: `/ 보유 ${selected.totalQuantity.toLocaleString()}분`,
                      emphasis: "primary",
                      ratio: {
                        value: selected.saleableQuantity,
                        total: selected.totalQuantity,
                      },
                    },
                    {
                      label: "난 묶음",
                      value: (connectedGroupCountLabel ?? 0).toLocaleString(),
                      unit: "개",
                    },
                    {
                      label: "최근 작업",
                      value: selected.recentWorkDate
                        ? formatShortDate(selected.recentWorkDate)
                        : "-",
                    },
                  ]}
                />
              }
            />
            {actionError?.id === selected.id ? (
              <InlineError className="mx-3 mt-2">
                {actionError.message}
              </InlineError>
            ) : null}
            <div>
              {editing ? (
                <form
                  className="grid gap-3 px-3 py-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setActionError(null);
                    void onUpdate(selected.id, form)
                      .then(() => setEditing(false))
                      .catch((error: Error) => {
                        setActionError({
                          id: selected.id,
                          message: error.message,
                        });
                      });
                  }}
                >
                  <DetailRow label="품종코드" value={selected.code} />
                  <FormField label="속">
                    <Input
                      className="h-9"
                      required
                      value={form.genus}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          genus: event.target.value,
                        }))
                      }
                    />
                  </FormField>
                  <FormField label="품종명">
                    <Input
                      className="h-9"
                      required
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                    />
                  </FormField>
                  <FormField label="별칭">
                    <Input
                      className="h-9"
                      value={form.alias}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          alias: event.target.value,
                        }))
                      }
                    />
                  </FormField>
                  <PotSizeInput
                    label="기본 화분 크기"
                    value={form.defaultPotSize}
                    onChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        defaultPotSize: value,
                      }))
                    }
                  />
                  <ColorField
                    color={form.color}
                    onChange={(color) =>
                      setForm((current) => ({ ...current, color }))
                    }
                  />
                  <label className="space-y-1 text-xs font-semibold text-[#425047]">
                    <span>특징/설명</span>
                    <Textarea
                      value={form.description}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          description: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#425047]">
                    <span>메모</span>
                    <Textarea
                      value={form.memo}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          memo: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className="flex justify-end">
                    <Button type="submit">저장</Button>
                  </div>
                </form>
              ) : selected.alias?.trim() ||
                selected.description?.trim() ||
                selected.memo?.trim() ? (
                <DetailFields>
                  <DetailField label="별칭" value={selected.alias} />
                  <DetailField
                    label="특징/설명"
                    value={selected.description}
                    span="full"
                  />
                  <DetailField label="메모" value={selected.memo} span="full" />
                </DetailFields>
              ) : null}
            </div>
            <div className="border-t border-border px-3 py-2">
              <h3 className="text-xs font-bold">
                연결된 난 묶음{" "}
                <span className="text-primary">
                  ({connectedGroupCountLabel ?? 0}개)
                </span>
              </h3>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[440px] text-xs">
                  <thead className="bg-muted">
                    <tr>
                      {["위치", "수량(분)", "상태", "최근 작업"].map(
                        (label) => (
                          <th
                            className="px-2 py-1.5 text-left font-semibold"
                            key={label}
                          >
                            {label}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {loadingGroups ? (
                      <tr>
                        <td
                          className="px-2 py-6 text-center text-[#758078]"
                          colSpan={4}
                        >
                          불러오는 중
                        </td>
                      </tr>
                    ) : connectedGroups.length ? (
                      connectedGroups.map((group) => (
                        <tr
                          className="border-b border-[#e4e8e4]"
                          key={group.id}
                        >
                          <td className="px-2 py-1.5">{group.location}</td>
                          <td className="px-2 py-1.5">{group.quantity}</td>
                          <td className="px-2 py-1.5">{group.status}</td>
                          <td className="px-2 py-1.5">
                            {group.latestWork ?? "-"}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          className="px-2 py-6 text-center text-[#758078]"
                          colSpan={4}
                        >
                          연결된 난 묶음 없음
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <DetailFooterMeta
              items={[
                `등록 ${formatShortDate(selected.registeredAt)}`,
                `수정 ${formatShortDate(selected.updatedAt)}`,
              ]}
            />
          </DetailCard>
        ) : null}
      </TabSplit>
    </TabStack>
  );
}
