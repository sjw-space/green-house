"use client";

import { Merge, Pencil, Trash2 } from "lucide-react";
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
import { pushMobileDetailPanel } from "@/shared/lib/mobileDetailPanel";
import { useDraftChanged, useEditBack } from "@/shared/ui/useEditBack";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type {
  ConnectedOrchidGroup,
  Variety,
  VarietyMergeRecord,
  VarietyPayload,
} from "../../model/types";
import { withParticle } from "@/shared/lib/koreanParticle";
import { findTakenName, namingNote } from "../../lib/varietyNaming";
import { mergeRecordLine } from "../../lib/varietyMerge";
import { DetailRow } from "../common/InventoryPrimitives";
import { ColorField } from "../common/ColorField";
import { PotSizeInput } from "../common/PotSizeInput";
import { Input } from "@/shared/ui/primitives/input";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { FormField } from "@/shared/ui/FormField";
import { Button } from "@/shared/ui/primitives/button";
import { useConfirm } from "@/shared/ui/ConfirmDialog";
import { InlineError } from "@/shared/ui/InlineError";

const connectedGroupColumns: ColumnDef<ConnectedOrchidGroup, unknown>[] = [
  {
    accessorKey: "location",
    header: "위치",
    size: 180,
    meta: { cellClassName: "font-semibold" },
  },
  {
    accessorKey: "quantity",
    header: "수량(분)",
    cell: ({ row }) => row.original.quantity.toLocaleString(),
    size: 90,
    meta: { align: "right" },
  },
  {
    accessorKey: "status",
    header: "상태",
    cell: ({ row }) => (
      <StatusBadge tone={connectedGroupStatusTone(row.original.status)}>
        {row.original.status}
      </StatusBadge>
    ),
    size: 80,
  },
  {
    accessorKey: "latestWork",
    header: "최근 작업",
    cell: ({ row }) => row.original.latestWork ?? "-",
    size: 110,
  },
];

function UnnamedNote() {
  return (
    <>
      {" "}
      <span className="ml-1 text-xs font-normal text-muted-foreground">
        이름 미정
      </span>
    </>
  );
}

function connectedGroupStatusTone(status: ConnectedOrchidGroup["status"]) {
  if (status === "이상") return "red";
  if (status === "주의") return "orange";
  return "green";
}

export function VarietyView({
  toolbar,
  emptyAction,
  hasAppliedFilters = false,
  loading,
  pageData,
  connectedGroups,
  merges,
  lookup,
  selectedId,
  loadingGroups = false,
  onSelect,
  onCreate,
  onUpdate,
  onDeactivate,
  onDelete,
  onMerge,
  onPageChange,
  onPageSizeChange,
}: {
  toolbar: DataTableToolbar;
  emptyAction?: ReactNode;
  hasAppliedFilters?: boolean;
  loading: boolean;
  pageData: Page<Variety>;
  connectedGroups: Variety["connectedGroups"];
  merges: VarietyMergeRecord[];
  /** Every active variety, to notice a name that is taken. */
  lookup: Variety[];
  selectedId: number;
  loadingGroups?: boolean;
  onSelect: (id: number) => void;
  onCreate: () => void;
  onUpdate: (varietyId: number, payload: VarietyPayload) => Promise<void>;
  onDeactivate: (varietyId: number) => Promise<void>;
  onDelete: (varietyId: number) => Promise<void>;
  onMerge: (variety: Variety, otherId?: number) => void;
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
  // Merging the edited variety into another one opens that one, not its form.
  const [editingId, setEditingId] = useState<number | null>(null);
  const editing = selected != null && editingId === selected.id;
  const setEditing = (on: boolean) =>
    setEditingId(on ? (selected?.id ?? null) : null);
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
  const nameTaken =
    editing && selected ? findTakenName(selected, form, lookup) : null;
  useEditBack({
    editing,
    changed: useDraftChanged(editing, form),
    onDiscard: () => setEditing(false),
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
        cell: ({ row }) => (
          <>
            {row.original.name}
            {row.original.unnamed ? <UnnamedNote /> : null}
          </>
        ),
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
        mobileDetail
        selectionInUrl={false}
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
          pageList
          title="품종 목록"
          totalLabel={`총 ${pageData.totalElements.toLocaleString()}개`}
          totalPages={pageData.totalPages}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          onRowClick={(row) => {
            setEditing(false);
            onSelect(row.id);
            pushMobileDetailPanel();
          }}
          mobileCard={(row) => (
            <>
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-base font-bold">
                  {row.name}
                  {row.unnamed ? <UnnamedNote /> : null}
                </span>
                <StatusBadge tone={row.status === "ACTIVE" ? "green" : "gray"}>
                  {row.status === "ACTIVE" ? "활성" : "비활성"}
                </StatusBadge>
              </span>
              <span className="mt-1 block truncate text-sm text-muted-foreground">
                {[row.code, row.genus, row.potSize].filter(Boolean).join(" · ")}
              </span>
            </>
          )}
        />

        {selected ? (
          <DetailCard className="flex flex-col">
            <DetailHeader
              meta={[selected.code, selected.genus, selected.potSize]}
              title={
                // Phones lay the name out as text, so a long one takes two lines and then `…`.
                <span className="items-center gap-2 lg:inline-flex">
                  {selected.color ? (
                    <span
                      role="img"
                      aria-label={`품종 색상 ${selected.color}`}
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15 max-lg:mr-1.5 max-lg:inline-block max-lg:align-[-0.1em]"
                      style={{ backgroundColor: selected.color }}
                    />
                  ) : null}
                  {selected.name}
                </span>
              }
              status={
                <>
                  {selected.unnamed ? (
                    <StatusBadge shape="pill" tone="gray">
                      이름 미정
                    </StatusBadge>
                  ) : null}
                  <StatusBadge
                    shape="pill"
                    tone={selected.status === "ACTIVE" ? "green" : "gray"}
                  >
                    {selected.status === "ACTIVE" ? "활성" : "비활성"}
                  </StatusBadge>
                </>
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
                // 되돌릴 수 없는 작업은 뒤에 두어 폭이 좁으면 먼저 ⋯ 메뉴로 접힌다.
                editing ? null : (
                  <>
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
                          void onDeactivate(selected.id).catch(
                            (error: Error) => {
                              setActionError({
                                id: selected.id,
                                message: error.message,
                              });
                            },
                          );
                        }}
                      >
                        비활성화
                      </DetailActionButton>
                    ) : null}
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
                    <DetailActionButton
                      icon={Merge}
                      onClick={() => onMerge(selected)}
                    >
                      합치기
                    </DetailActionButton>
                  </>
                )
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
            {editing ? (
              <form
                className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-2"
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
                {nameTaken ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
                    <p role="status" className="min-w-0 break-words">
                      <strong className="block">
                        {withParticle(nameTaken.name, "은/는")} 이미 있습니다.
                      </strong>
                      같은 꽃이면 합쳐 주세요.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onMerge(nameTaken, selected.id)}
                    >
                      {withParticle(nameTaken.name, "와/과")} 합치기
                    </Button>
                  </div>
                ) : selected.unnamed &&
                  form.name.trim() &&
                  form.name.trim() !== selected.name ? (
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    {namingNote(
                      withParticle(selected.name, "은/는"),
                      connectedGroupCountLabel ?? 0,
                    )}
                  </p>
                ) : null}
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
                  <Button type="submit" disabled={nameTaken != null}>
                    저장
                  </Button>
                </div>
              </form>
            ) : (
              <>
                {selected.alias?.trim() ||
                selected.description?.trim() ||
                selected.memo?.trim() ? (
                  <DetailFields>
                    <DetailField label="별칭" value={selected.alias} />
                    <DetailField
                      label="특징/설명"
                      value={selected.description}
                      span="full"
                    />
                    <DetailField
                      label="메모"
                      value={selected.memo}
                      span="full"
                    />
                  </DetailFields>
                ) : null}
                {merges.length ? (
                  <section
                    aria-label="이름 기록"
                    className="border-t border-border-subtle px-3 py-2"
                  >
                    <h3 className="text-sm font-bold">이름 기록</h3>
                    <ul className="mt-1 max-h-40 divide-y divide-border-subtle overflow-y-auto text-sm">
                      {merges.map((record) => (
                        <li key={record.id} className="flex gap-3 py-1.5">
                          <span className="shrink-0 text-muted-foreground tabular-nums">
                            {formatShortDate(record.mergedAt)}
                          </span>
                          <span className="min-w-0 break-words">
                            {mergeRecordLine(record, selected.name)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
                {/* 연결된 난 묶음 표는 패널의 남은 높이를 모두 차지하고 그 안에서 스크롤한다. */}
                <div className="flex min-h-[16rem] flex-1 flex-col px-3 py-2">
                  <div className="min-h-0 flex-1">
                    <DataTable
                      columns={connectedGroupColumns}
                      data={connectedGroups}
                      emptyMessage="연결된 난 묶음 없음"
                      getRowId={(row) => String(row.id)}
                      isLoading={loadingGroups}
                      settingsKey="inventory.varieties.connectedGroups"
                      title="연결된 난 묶음"
                      totalLabel={`${(connectedGroupCountLabel ?? 0).toLocaleString()}개`}
                    />
                  </div>
                </div>
                <DetailFooterMeta
                  items={[
                    `등록 ${formatShortDate(selected.registeredAt)}`,
                    `수정 ${formatShortDate(selected.updatedAt)}`,
                  ]}
                />
              </>
            )}
          </DetailCard>
        ) : null}
      </TabSplit>
    </TabStack>
  );
}
