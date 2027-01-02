"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type {
  WorkOperation,
  WorkOperationCancellationEligibility,
} from "@/entities/farm/types";
import { createUuid } from "@/shared/lib/id";
import {
  DialogFrame,
  DialogNotice,
  DialogSection,
  DialogTable,
  RowNo,
} from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Textarea } from "@/shared/ui/primitives/textarea";
import {
  cancelWorkOperation,
  getWorkOperationCancellationEligibility,
} from "../../api/workRecordApi";
import { Button } from "@/shared/ui/primitives/button";

import { workRecordQueryKeys } from "@/features/work-record/model/workRecordQueryKeys";
export function WorkOperationVoidDialog({
  operation,
  onClose,
  onSaved,
}: {
  operation: WorkOperation;
  onClose: () => void;
  onSaved: (operation: WorkOperation) => void;
}) {
  const [reason, setReason] = useState("");
  const [idempotencyKey] = useState(() =>
    `work-cancel-${operation.id}-${createUuid()}`.slice(0, 100),
  );
  const eligibility = useQuery({
    queryKey: workRecordQueryKeys.operations.cancelEligibility(operation.id),
    queryFn: () => getWorkOperationCancellationEligibility(operation.id),
  });
  const voidMutation = useMutation({
    mutationFn: () =>
      cancelWorkOperation(operation.id, {
        idempotencyKey,
        reason: reason.trim(),
      }),
    onSuccess(updated) {
      onSaved(updated);
      onClose();
    },
  });
  const data = eligibility.data;
  const visibleOperations = data?.affectedOperations.slice(0, 5) ?? [];
  const remainingOperationCount = Math.max(
    0,
    (data?.affectedOperations.length ?? 0) - visibleOperations.length,
  );
  const visibleOrchidGroups = data?.affectedOrchidGroups.slice(0, 5) ?? [];
  const remainingOrchidGroupSummary = summarizeRemainingOrchidGroups(
    data?.affectedOrchidGroups.slice(5) ?? [],
  );
  const error =
    eligibility.error instanceof Error
      ? eligibility.error.message
      : voidMutation.error instanceof Error
        ? voidMutation.error.message
        : null;

  return (
    <DialogFrame
      title="작업 취소"
      context="아래 작업과 난 묶음에 적용된 내용을 되돌립니다."
      width="max-w-2xl"
      form
      saving={voidMutation.isPending}
      error={error}
      closeLabel="닫기"
      actions={
        <Button
          variant="destructive-outline"
          disabled={
            !data?.cancellable || !reason.trim() || voidMutation.isPending
          }
          onClick={() => voidMutation.mutate()}
        >
          {voidMutation.isPending ? "취소 중…" : "작업 취소"}
        </Button>
      }
      onClose={onClose}
    >
      {eligibility.isPending ? (
        <p
          role="status"
          className="py-6 text-center text-sm text-muted-foreground"
        >
          되돌릴 수 있는지 확인하는 중입니다.
        </p>
      ) : data ? (
        <>
          {data.cancellable ? (
            <DialogNotice tone="good">
              후속 변경이 없어 이 작업을 취소할 수 있습니다.
            </DialogNotice>
          ) : (
            <DialogNotice tone="bad">
              <strong className="font-semibold">
                지금은 취소할 수 없습니다.
              </strong>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {data.blockers.map((blocker) => (
                  <li key={`${blocker.code}-${blocker.message}`}>
                    {blocker.message}
                    {blocker.count > 1 ? ` (${blocker.count}건)` : ""}
                  </li>
                ))}
              </ul>
            </DialogNotice>
          )}
          <DialogSection
            title={`함께 취소되는 작업 ${data.affectedOperations.length}건`}
          >
            <DialogTable>
              <tbody>
                {visibleOperations.map((item, index) => (
                  <tr key={item.workOperationId}>
                    <RowNo index={index} />
                    <td className="font-semibold">{item.title}</td>
                    <td className="text-muted-foreground max-lg:hidden">
                      {item.workTypeName}
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {item.workDate}
                    </td>
                    <td className="text-muted-foreground max-lg:hidden">
                      #{item.workOperationId}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      {item.primary ? "선택한 작업" : "연관 작업"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DialogTable>
            {remainingOperationCount > 0 ? (
              <DialogNotice>
                그 외 연관된 작업 {remainingOperationCount}개
              </DialogNotice>
            ) : null}
          </DialogSection>
          <DialogSection
            title={`영향받는 난 묶음 ${data.affectedOrchidGroups.length}건`}
          >
            {data.affectedOrchidGroups.length > 0 ? (
              <DialogTable>
                <tbody>
                  {visibleOrchidGroups.map((group, index) => (
                    <tr key={`${group.orchidGroupId}-${group.impactType}`}>
                      <RowNo index={index} />
                      <td className="font-semibold">
                        {group.varietyName ?? "품종 정보 없음"}
                      </td>
                      <td className="text-muted-foreground">
                        #{group.orchidGroupId}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        {group.quantity !== null
                          ? `현재 ${group.quantity}분`
                          : null}
                      </td>
                      <td className="text-right">
                        {impactLabel[group.impactType]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DialogTable>
            ) : (
              <DialogNotice>직접 변경되는 난 묶음은 없습니다.</DialogNotice>
            )}
            {remainingOrchidGroupSummary ? (
              <DialogNotice>그 외 {remainingOrchidGroupSummary}</DialogNotice>
            ) : null}
          </DialogSection>
          <CardFields>
            <CardRow>
              <FormField label="취소 사유" required>
                <Textarea
                  maxLength={1000}
                  placeholder="잘못 입력한 작업 내용과 취소 이유를 남겨주세요."
                  required
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </FormField>
            </CardRow>
          </CardFields>
          <DialogNotice>
            실제로 수행한 작업이 아니라 잘못 등록한 작업을 바로잡을 때만
            사용하세요. 기존 기록과 보상 이력은 삭제되지 않습니다.
          </DialogNotice>
        </>
      ) : null}
    </DialogFrame>
  );
}

const impactLabel = {
  RECORD_CANCELED: "작업 기록만 취소",
  RESTORED: "작업 전 상태로 복구",
  CREATION_CANCELED: "생성 취소",
} as const;

const summaryImpactOrder = [
  "CREATION_CANCELED",
  "RESTORED",
  "RECORD_CANCELED",
] as const;

function summarizeRemainingOrchidGroups(
  groups: WorkOperationCancellationEligibility["affectedOrchidGroups"],
) {
  return summaryImpactOrder
    .map((impactType) => {
      const count = groups.filter(
        (group) => group.impactType === impactType,
      ).length;
      return count > 0 ? `${impactLabel[impactType]} ${count}개` : null;
    })
    .filter((item): item is string => item !== null)
    .join(", ");
}
