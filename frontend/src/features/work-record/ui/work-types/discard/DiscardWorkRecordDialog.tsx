"use client";

import { useState } from "react";
import type { OrchidGroup } from "@/entities/farm/types";
import { TextField } from "../../common/FormFields";
import {
  DialogFrame,
  DialogNotice,
  DialogTable,
  RowNo,
  RowNoHead,
} from "@/shared/ui/DialogFrame";
import {
  CardFields,
  CardRow,
  tableControlClassName,
} from "@/shared/ui/CardFields";
import { Input } from "@/shared/ui/primitives/input";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";

type DiscardResult = {
  orchidGroupId: number;
  discardQuantity: number;
  reason: string | null;
};

export function DiscardWorkRecordDialog({
  groups,
  initialCompletedDate,
  initialWorker,
  onClose,
  onSubmit,
}: {
  groups: OrchidGroup[];
  initialCompletedDate: string;
  initialWorker: string;
  onClose: () => void;
  onSubmit: (values: {
    completedDate: string;
    worker: string | null;
    results: DiscardResult[];
  }) => Promise<void>;
}) {
  const [completedDate, setCompletedDate] = useState(initialCompletedDate);
  const [worker, setWorker] = useState(initialWorker);
  const [quantities, setQuantities] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      groups.map((group) => [group.id, String(group.quantity)]),
    ),
  );
  const [reasons, setReasons] = useState<Record<number, string>>(() =>
    Object.fromEntries(groups.map((group) => [group.id, ""])),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = groups.reduce(
    (sum, group) => sum + (Number(quantities[group.id]) || 0),
    0,
  );

  async function submit() {
    if (!completedDate) {
      setError("작업일을 입력해주세요.");
      return;
    }
    const invalid = groups.find((group) => {
      const quantity = Number(quantities[group.id]);
      return (
        !Number.isInteger(quantity) || quantity < 1 || quantity > group.quantity
      );
    });
    if (invalid) {
      setError(
        `${invalid.varietyName}의 폐기 수량은 1 이상 ${invalid.quantity} 이하로 입력해주세요.`,
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        completedDate,
        worker: worker.trim() || null,
        results: groups.map((group) => ({
          orchidGroupId: group.id,
          discardQuantity: Number(quantities[group.id]),
          reason: reasons[group.id]?.trim() || null,
        })),
      });
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "폐기 작업 기록을 저장하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogFrame
      title="폐기 작업 결과 입력"
      context="여러 품종은 품종별 작업으로 나뉘어 저장됩니다."
      facts={[
        { label: "난 묶음", value: `${groups.length}개` },
        {
          label: "폐기 합계",
          value: `${total.toLocaleString()}분`,
          tone: "bad",
        },
      ]}
      width="max-w-3xl"
      phoneBack="작업 등록"
      form
      saving={saving}
      error={error}
      actions={
        <Button
          variant="destructive-outline"
          disabled={saving || groups.length === 0}
          onClick={() => void submit()}
        >
          {saving ? "처리 중" : "폐기 작업 기록 저장"}
        </Button>
      }
      onClose={onClose}
    >
      <CardFields>
        <CardRow columns={2}>
          <TextField
            label="작업일"
            required
            type="date"
            value={completedDate}
            onChange={setCompletedDate}
          />
          <TextField label="작업자" value={worker} onChange={setWorker} />
        </CardRow>
      </CardFields>
      {/* Phones: the two inputs go under the name of the group. */}
      <DialogTable className="max-lg:block max-lg:[&_tbody]:block max-lg:[&_td]:h-auto! max-lg:[&_td]:border-0 max-lg:[&_thead]:hidden max-lg:[&_tr]:border-b max-lg:[&_tr]:border-border-subtle">
        <thead>
          <tr>
            <RowNoHead />
            <th>난 묶음</th>
            <th className="w-28 text-right">폐기 수량</th>
            <th className="w-2/5">폐기 사유</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group, index) => (
            <tr
              key={group.id}
              className="max-lg:grid max-lg:grid-cols-[7.5rem_minmax(0,1fr)] max-lg:gap-y-1 max-lg:pb-2"
            >
              <RowNo index={index} className="max-lg:hidden" />
              <td className="py-1 leading-[18px] max-lg:col-span-full max-lg:pt-1.5">
                <p className="font-semibold">{group.varietyName}</p>
                <p className="text-meta text-muted-foreground">
                  {group.houseNumber}동 {group.physicalBedNumber}다이{" "}
                  {group.bedZoneName} · 현재 {group.quantity}분
                </p>
              </td>
              <td
                className={cn(
                  tableControlClassName,
                  "max-lg:flex max-lg:items-center max-lg:gap-2 max-lg:pl-0!",
                )}
              >
                <span
                  aria-hidden="true"
                  className="shrink-0 text-sm text-muted-foreground lg:hidden"
                >
                  폐기
                </span>
                <Input
                  aria-label={`${group.varietyName} 폐기 수량`}
                  required
                  type="number"
                  placeholder="수량"
                  value={quantities[group.id] ?? ""}
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => {
                    const { value } = event.target;
                    setQuantities((current) => ({
                      ...current,
                      [group.id]: value,
                    }));
                  }}
                />
              </td>
              <td className={tableControlClassName}>
                <Input
                  aria-label={`${group.varietyName} 폐기 사유`}
                  placeholder="사유"
                  value={reasons[group.id] ?? ""}
                  onChange={(event) => {
                    const { value } = event.target;
                    setReasons((current) => ({
                      ...current,
                      [group.id]: value,
                    }));
                  }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </DialogTable>
      <DialogNotice tone="warning">
        일부만 폐기하면 남은 수량을 유지하고, 전량 폐기하면 난 묶음이 폐기
        상태가 됩니다.
      </DialogNotice>
    </DialogFrame>
  );
}
