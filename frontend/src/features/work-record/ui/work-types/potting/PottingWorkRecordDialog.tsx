"use client";

import { useMemo, useState } from "react";
import type { House } from "@/entities/farm/types";
import {
  PottingExecutionForm,
  type PottingExecutionValues,
} from "@/entities/farm/ui/PottingExecutionForm";
import { WorkRecordVarietyNavigation } from "../../common/WorkRecordVarietyNavigation";
import { createUuid } from "@/shared/lib/id";
import type { InboundPottingExecutionPayload } from "../../../api/workRecordApi";
import type { InboundPottingCandidate } from "../../../model/types";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { Button } from "@/shared/ui/primitives/button";

export function PottingWorkRecordDialog({
  candidates,
  houses,
  workDate,
  worker,
  onClose,
  onSubmit,
}: {
  candidates: InboundPottingCandidate[];
  houses: House[];
  workDate: string;
  worker: string;
  onClose: () => void;
  onSubmit: (executions: InboundPottingExecutionPayload[]) => Promise<void>;
}) {
  const groups = useMemo(
    () => groupCandidatesByVariety(candidates),
    [candidates],
  );
  const [activeKey, setActiveKey] = useState(groups[0]?.key ?? "");
  const [executions, setExecutions] = useState<
    Map<number, InboundPottingExecutionPayload>
  >(new Map());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (candidates.length === 0) return null;

  const navigationItems = groups.map((group) => ({
    key: group.key,
    label: group.varietyName,
    completed: group.candidates.every((candidate) =>
      executions.has(candidate.id),
    ),
  }));
  const activeGroup = groups.find((group) => group.key === activeKey) ?? null;

  async function saveAll() {
    if (executions.size !== candidates.length) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit(
        candidates
          .map((candidate) => executions.get(candidate.id)!)
          .filter(Boolean),
      );
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "포트 작업 기록을 저장하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogFrame
      title="포트 작업 결과 입력"
      context={`${groups.length}품종 중 ${navigationItems.filter((item) => item.completed).length}품종 입력함`}
      width="max-w-4xl"
      phoneBack="작업 등록"
      form
      saving={saving}
      error={error}
      note={
        executions.size === candidates.length
          ? undefined
          : "모든 결과를 입력하면 저장할 수 있습니다."
      }
      tabs={
        <WorkRecordVarietyNavigation
          activeKey={activeKey}
          items={navigationItems}
          onSelect={setActiveKey}
        />
      }
      actions={
        <>
          {activeGroup?.candidates.map((candidate, index) => (
            <Button
              variant="outline"
              disabled={saving}
              form={formId(candidate.id)}
              key={candidate.id}
              type="submit"
            >
              {activeGroup.candidates.length > 1
                ? `입고 결과 ${index + 1} 입력 완료`
                : "현재 품종 입력 완료"}
            </Button>
          ))}
          <Button
            disabled={saving || executions.size !== candidates.length}
            onClick={() => void saveAll()}
          >
            {saving ? "저장 중" : "전체 작업 기록 저장"}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <div>
        {groups.map((group) => (
          <div
            className={group.key === activeKey ? "space-y-5" : "hidden"}
            key={group.key}
          >
            {group.candidates.map((candidate, index) => (
              <div key={candidate.id} className="space-y-3">
                {group.candidates.length > 1 ? (
                  <p className="text-[0.9375rem] font-semibold">
                    입고 결과 {index + 1}
                  </p>
                ) : null}
                <PottingExecutionForm
                  formId={formId(candidate.id)}
                  fixedPottingDate={workDate}
                  houses={houses}
                  initialActualQuantity={
                    candidate.actualQuantity ?? candidate.estimatedQuantity
                  }
                  initialPotSize={candidate.potSize}
                  initialWorker={worker}
                  onError={setError}
                  onRecordDirty={() =>
                    setExecutions((current) => {
                      if (!current.has(candidate.id)) return current;
                      const next = new Map(current);
                      next.delete(candidate.id);
                      return next;
                    })
                  }
                  onSubmit={async (values: PottingExecutionValues) => {
                    setExecutions((current) => {
                      const next = new Map(current);
                      next.set(candidate.id, {
                        idempotencyKey:
                          current.get(candidate.id)?.idempotencyKey ??
                          createUuid(),
                        inboundRecordId: candidate.id,
                        pottingDate: values.pottingDate,
                        results: values.results,
                        worker: values.worker,
                        memo: values.memo,
                      });
                      return next;
                    });
                  }}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </DialogFrame>
  );
}

function formId(candidateId: number) {
  return `potting-record-${candidateId}`;
}

type CandidateGroup = {
  key: string;
  varietyName: string;
  candidates: InboundPottingCandidate[];
};

function groupCandidatesByVariety(
  candidates: InboundPottingCandidate[],
): CandidateGroup[] {
  const groups = new Map<string, CandidateGroup>();

  candidates.forEach((candidate) => {
    const key =
      candidate.varietyId != null
        ? `variety:${candidate.varietyId}`
        : `name:${candidate.varietyName}`;
    const existing = groups.get(key);
    if (existing) {
      existing.candidates.push(candidate);
      return;
    }
    groups.set(key, {
      key,
      varietyName: candidate.varietyName,
      candidates: [candidate],
    });
  });

  return Array.from(groups.values());
}
