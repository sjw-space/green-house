"use client";

import { useState } from "react";
import type { InboundPottingCandidate } from "../../model/types";
import { DialogCard, DialogFrame } from "@/shared/ui/DialogFrame";
import { Input } from "@/shared/ui/primitives/input";
import { Button } from "@/shared/ui/primitives/button";

export function InboundPottingTargetDialog({
  candidates,
  initialSelectedIds,
  onClose,
  onConfirm,
}: {
  candidates: InboundPottingCandidate[];
  initialSelectedIds: Set<number>;
  onClose: () => void;
  onConfirm: (selectedIds: Set<number>) => void;
}) {
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(initialSelectedIds),
  );
  const [keyword, setKeyword] = useState("");
  const visible = candidates.filter((candidate) =>
    `${candidate.varietyName} ${candidate.tempLocation ?? ""}`
      .toLowerCase()
      .includes(keyword.trim().toLowerCase()),
  );

  return (
    <DialogFrame
      title="포트 작업 대상 선택"
      context="포트 작업 대기 중인 유리병 모종입니다."
      width="max-w-2xl"
      phoneBack="작업 등록"
      tabs={
        <Input
          autoFocus
          aria-label="품종 또는 임시 위치 검색"
          className="h-9 rounded-sm border-0 shadow-[0_0_0_1px_rgb(23_37_27/0.1)] max-lg:h-11"
          placeholder="품종 또는 임시 위치 검색"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
      }
      note={`${selectedIds.size}건 선택`}
      actions={
        <Button
          disabled={selectedIds.size === 0}
          onClick={() => onConfirm(new Set(selectedIds))}
        >
          대상 확정
        </Button>
      }
      onClose={onClose}
    >
      <DialogCard className="divide-y divide-track p-0">
        {visible.map((candidate) => (
          <label
            className="flex min-h-9 cursor-pointer items-center gap-3 px-3 py-1 hover:bg-[#f3f6f2] max-lg:min-h-12"
            key={candidate.id}
          >
            <input
              checked={selectedIds.has(candidate.id)}
              className="size-4 shrink-0 accent-primary max-lg:size-5"
              type="checkbox"
              onChange={() =>
                setSelectedIds((current) => {
                  const next = new Set(current);
                  if (next.has(candidate.id)) next.delete(candidate.id);
                  else next.add(candidate.id);
                  return next;
                })
              }
            />
            <span className="min-w-0 flex-1">
              <span className="font-semibold">{candidate.varietyName}</span>{" "}
              <span className="text-xs text-label">
                {candidate.tempLocation ?? "임시 위치 미지정"} · 예상{" "}
                {candidate.estimatedQuantity ?? "-"}분
              </span>
            </span>
            <span className="text-xs whitespace-nowrap text-label">
              예정 {candidate.pottingDueDate ?? "미지정"}
            </span>
          </label>
        ))}
        {visible.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            선택할 수 있는 입고 기록이 없습니다.
          </p>
        ) : null}
      </DialogCard>
    </DialogFrame>
  );
}
