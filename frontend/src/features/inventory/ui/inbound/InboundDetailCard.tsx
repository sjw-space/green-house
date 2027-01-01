"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DataTable } from "@/shared/ui/DataTable";
import {
  DetailActionButton,
  DetailCard,
  DetailField,
  DetailFields,
  DetailFooterMeta,
  DetailHeader,
  DetailNote,
  DetailStats,
  type DetailStatItem,
} from "@/shared/ui/DetailCard";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type {
  InboundOrchidGroup,
  InboundRecord,
  InboundRecordUpdatePayload,
} from "../../model/types";
import {
  createInboundEditForm,
  INBOUND_STATUS_LABELS,
  INBOUND_TYPE_LABELS,
  inboundStatusTone,
  toOptionalNumber,
} from "../../lib/inboundUi";
import { DetailRow } from "../common/InventoryPrimitives";
import { Input } from "@/shared/ui/primitives/input";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { FormField } from "@/shared/ui/FormField";
import { Button } from "@/shared/ui/primitives/button";

export function InboundDetailCard({
  record,
  editing,
  editForm,
  onToggleEditing,
  onEditFormChange,
  onSubmitUpdate,
  onOpenPotting,
  onOpenCancel,
  onOpenPottingVoid,
}: {
  record: InboundRecord;
  editing: boolean;
  editForm: InboundRecordUpdatePayload;
  onToggleEditing: (
    nextEditing: boolean,
    form: InboundRecordUpdatePayload,
  ) => void;
  onEditFormChange: (
    updater: (
      current: InboundRecordUpdatePayload,
    ) => InboundRecordUpdatePayload,
  ) => void;
  onSubmitUpdate: () => Promise<void>;
  onOpenPotting: () => void;
  onOpenCancel: () => void;
  onOpenPottingVoid: () => void;
}) {
  const groups = record.createdOrchidGroups;
  const stats = inboundStats(record);
  const dueDateInStats = stats.some(({ label }) => label === "포트 예정일");
  const editButton = record.editable ? (
    <DetailActionButton
      onClick={() => onToggleEditing(!editing, createInboundEditForm(record))}
    >
      {editing ? "취소" : "수정"}
    </DetailActionButton>
  ) : null;
  // 포트 작업이 다음 단계면 그 단추를 고정하고, 수정은 접히는 단추 맨 앞으로 옮긴다.
  const pottingButton = record.availableActions.includes("EXECUTE_POTTING") ? (
    <DetailActionButton tone="primary" onClick={onOpenPotting}>
      포트 작업 실행
    </DetailActionButton>
  ) : null;
  return (
    <DetailCard className="flex flex-col">
      <DetailHeader
        meta={[
          `입고 #${record.id}`,
          INBOUND_TYPE_LABELS[record.inboundType],
          formatShortDate(record.inboundDate),
          record.genus,
        ]}
        title={record.varietyName}
        status={
          <StatusBadge tone={inboundStatusTone(record.status)}>
            {INBOUND_STATUS_LABELS[record.status]}
          </StatusBadge>
        }
        summary={<DetailStats items={stats} />}
        primaryAction={editing ? editButton : (pottingButton ?? editButton)}
        actions={
          editing ? null : (
            <>
              {pottingButton ? editButton : null}
              {record.availableActions.includes("VOID_POTTING") ? (
                <DetailActionButton tone="danger" onClick={onOpenPottingVoid}>
                  포트 작업 취소
                </DetailActionButton>
              ) : null}
              {record.availableActions.includes("CANCEL") ? (
                <DetailActionButton tone="danger" onClick={onOpenCancel}>
                  입고 취소
                </DetailActionButton>
              ) : null}
            </>
          )
        }
      />
      {editing ? (
        <InboundEditForm
          editForm={editForm}
          record={record}
          onChange={onEditFormChange}
          onSubmit={onSubmitUpdate}
          onCancel={() => onToggleEditing(false, createInboundEditForm(record))}
        />
      ) : (
        <>
          <DetailNote label="메모" value={record.memo} />
          {record.tempLocation?.trim() ||
          (record.pottingDueDate && !dueDateInStats) ||
          record.worker?.trim() ? (
            <div data-detail-head>
              <DetailFields className="max-lg:border-b max-lg:border-border-subtle">
                <DetailField label="임시 위치" value={record.tempLocation} />
                <DetailField
                  label="포트 예정일"
                  value={
                    !dueDateInStats && record.pottingDueDate
                      ? formatShortDate(record.pottingDueDate)
                      : null
                  }
                />
                <DetailField label="작업자" value={record.worker} />
              </DetailFields>
            </div>
          ) : null}
          {/* 배치된 난 묶음 표는 입고 유형과 무관하게 남은 높이를 모두 차지한다. */}
          <div className="flex min-h-[14rem] flex-1 flex-col max-lg:px-3 max-lg:py-2">
            <div className="min-h-0 flex-1">
              <DataTable
                section
                columns={inboundGroupColumns}
                data={groups}
                emptyMessage="배치된 난 묶음이 없습니다."
                getRowId={(row) => String(row.id)}
                settingsKey="inventory.inbound.createdGroups"
                title="배치된 난 묶음"
                totalLabel={`${groups.length.toLocaleString()}개`}
              />
            </div>
          </div>
          <DetailFooterMeta
            items={[
              `등록 ${formatShortDate(record.createdAt)}`,
              `수정 ${formatShortDate(record.updatedAt)}`,
            ]}
          />
        </>
      )}
    </DetailCard>
  );
}

/** 값이 있는 항목만 보여준다. 입고 유형으로 표시를 나누지 않는다. */
function inboundStats(record: InboundRecord): DetailStatItem[] {
  const groups = record.createdOrchidGroups;
  const items: DetailStatItem[] = [
    {
      label: "배치 수량",
      value: record.placedQuantity.toLocaleString(),
      unit: "분",
      sub:
        record.estimatedQuantity == null
          ? undefined
          : `/ 예상 ${record.estimatedQuantity.toLocaleString()}분`,
    },
    { label: "난 묶음", value: groups.length.toLocaleString(), unit: "개" },
  ];
  if (record.pottingDate) {
    items.push({
      label: "포트 작업일",
      value: formatShortDate(record.pottingDate),
    });
  } else if (groups.length === 1) {
    items.push({ label: "배치 위치", value: groups[0].location });
  } else if (record.pottingDueDate) {
    items.push({
      label: "포트 예정일",
      value: formatShortDate(record.pottingDueDate),
    });
  }
  return items;
}

function groupStatusTone(status: string) {
  if (status === "이상") return "red";
  if (status === "주의") return "orange";
  return "green";
}

const inboundGroupColumns: ColumnDef<InboundOrchidGroup, unknown>[] = [
  {
    id: "group",
    header: "묶음",
    cell: ({ row }) => `#${row.original.id}`,
    size: 60,
    meta: { cellClassName: "text-muted-foreground" },
  },
  {
    accessorKey: "location",
    header: "위치",
    cell: ({ row }) => (
      <>
        <strong className="font-semibold">{row.original.location}</strong>
        {row.original.placementType ? (
          <span className="ml-1.5 text-muted-foreground">
            {row.original.placementType}
          </span>
        ) : null}
      </>
    ),
    size: 170,
  },
  {
    accessorKey: "quantity",
    header: "수량",
    cell: ({ row }) => `${row.original.quantity.toLocaleString()}분`,
    size: 76,
    meta: { align: "right" },
  },
  {
    accessorKey: "potSize",
    header: "화분",
    cell: ({ row }) => row.original.potSize ?? "-",
    size: 62,
  },
  {
    accessorKey: "ageYear",
    header: "년생",
    cell: ({ row }) =>
      row.original.ageYear == null ? "-" : `${row.original.ageYear}년생`,
    size: 68,
  },
  {
    accessorKey: "status",
    header: "상태",
    cell: ({ row }) => (
      <StatusBadge tone={groupStatusTone(row.original.status)}>
        {row.original.status}
      </StatusBadge>
    ),
    size: 80,
  },
];

function InboundEditForm({
  record,
  editForm,
  onChange,
  onSubmit,
  onCancel,
}: {
  record: InboundRecord;
  editForm: InboundRecordUpdatePayload;
  onChange: (
    updater: (
      current: InboundRecordUpdatePayload,
    ) => InboundRecordUpdatePayload,
  ) => void;
  onSubmit: () => Promise<void>;
  onCancel: () => void;
}) {
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit();
      }}
    >
      <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto px-(--pane-x) py-2 @md:grid-cols-2">
        <DetailRow
          label="입고 유형"
          value={INBOUND_TYPE_LABELS[record.inboundType]}
        />
        <DetailRow
          label="품종명"
          value={`${record.genus} / ${record.varietyName}`}
        />
        <FormField label="입고일">
          <Input
            className="h-9"
            required
            type="date"
            value={editForm.inboundDate}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                inboundDate: event.target.value,
              }))
            }
          />
        </FormField>
        <FormField label="예상 수량">
          <Input
            className="h-9"
            type="number"
            value={editForm.estimatedQuantity ?? ""}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                estimatedQuantity: toOptionalNumber(event.target.value),
              }))
            }
          />
        </FormField>
        <FormField label="임시 위치">
          <Input
            className="h-9"
            value={editForm.tempLocation ?? ""}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                tempLocation: event.target.value,
              }))
            }
          />
        </FormField>
        <FormField label="포트 예정일">
          <Input
            className="h-9"
            type="date"
            value={editForm.pottingDueDate ?? ""}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                pottingDueDate: event.target.value || undefined,
              }))
            }
          />
        </FormField>
        <FormField label="작업자">
          <Input
            className="h-9"
            value={editForm.worker ?? ""}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                worker: event.target.value,
              }))
            }
          />
        </FormField>
        <label className="space-y-1 text-xs font-semibold text-foreground-subtle @md:col-span-2">
          <span>메모</span>
          <Textarea
            value={editForm.memo ?? ""}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                memo: event.target.value,
              }))
            }
          />
        </label>
      </div>
      <div className="flex shrink-0 justify-end gap-2 border-t border-border-subtle px-(--pane-x) py-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit">저장</Button>
      </div>
    </form>
  );
}
