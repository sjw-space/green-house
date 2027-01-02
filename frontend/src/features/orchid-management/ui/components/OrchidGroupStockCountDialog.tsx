"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { OrchidGroup } from "@/entities/farm/types";
import { createUuid } from "@/shared/lib/id";
import { ApiError } from "@/shared/api/client";
import {
  DialogFrame,
  DialogNotice,
  DialogSection,
  DialogStatus,
  DialogTable,
  RowNo,
  RowNoHead,
} from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Input } from "@/shared/ui/primitives/input";
import { Textarea } from "@/shared/ui/primitives/textarea";
import {
  countOrchidGroup,
  getStockCountContext,
  getStockCounts,
  type StockCountContext,
} from "../../api/orchidManagementApi";
import { Button } from "@/shared/ui/primitives/button";

import { farmQueryKeys } from "@/entities/farm/model/farmQueryKeys";
export default function OrchidGroupStockCountDialog({
  orchidGroup,
  onClose,
  onSaved,
}: {
  orchidGroup: OrchidGroup;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [pending, setPending] = useState(false);
  const context = useQuery({
    queryKey: farmQueryKeys.orchidGroups.stockCountContext(orchidGroup.id),
    queryFn: ({ signal }) => getStockCountContext(orchidGroup.id, signal),
    staleTime: 0,
    enabled: !pending,
  });
  if (context.isPending || context.isError)
    return (
      <DialogStatus
        title="실사 수량 조정"
        loading="현재 장부 확인 중"
        error={context.error?.message}
        onRetry={() => void context.refetch()}
        onClose={onClose}
      />
    );
  return (
    <StockCountForm
      key={context.data.stateRevision}
      orchidGroup={orchidGroup}
      context={context.data}
      onPendingChange={setPending}
      onClose={onClose}
      onSaved={onSaved}
      onRefresh={() => void context.refetch()}
    />
  );
}

function StockCountForm({
  orchidGroup,
  context,
  onPendingChange,
  onClose,
  onSaved,
  onRefresh,
}: {
  orchidGroup: OrchidGroup;
  context: StockCountContext;
  onPendingChange: (pending: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
  onRefresh: () => void;
}) {
  const groupId = orchidGroup.id;
  const formId = useId();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState(String(context.quantity));
  const [reason, setReason] = useState("");
  const [worker, setWorker] = useState("");
  const [memo, setMemo] = useState("");
  const [key] = useState(createUuid);
  const [validation, setValidation] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () =>
      countOrchidGroup(groupId, {
        idempotencyKey: key,
        expectedRevision: context.stateRevision!,
        countedDate: context.businessDate!,
        actualQuantity: Number(quantity),
        reason: reason.trim(),
        worker: worker.trim() || undefined,
        memo: memo.trim() || undefined,
      }),
    onMutate: () => onPendingChange(true),
    onSettled: () => onPendingChange(false),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: farmQueryKeys.orchidGroups.detail(groupId),
        }),
        queryClient.invalidateQueries({ queryKey: farmQueryKeys.status.all }),
      ]);
      onSaved();
      onClose();
    },
  });
  const stale =
    mutation.error instanceof ApiError &&
    mutation.error.code === "STOCK_COUNT_STALE";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !quantity.trim() ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) < 0 ||
      !reason.trim()
    ) {
      setValidation("0 이상의 정수 수량과 실사 사유를 입력하세요.");
      return;
    }
    setValidation(null);
    mutation.mutate();
  }
  const ledger = context.quantity ?? 0;
  const difference = quantity.trim() ? Number(quantity) - ledger : NaN;
  const blocked = !context.adjustable || stale;
  return (
    <DialogFrame
      title="실사 수량 조정"
      context={orchidGroup.varietyName}
      facts={[
        { label: "장부", value: `${ledger}분` },
        {
          label: "차이",
          value: Number.isInteger(difference) ? signed(difference) : "–",
          tone: difference < 0 ? "bad" : difference > 0 ? "good" : "default",
        },
        { label: "확인 업무일", value: context.businessDate },
      ]}
      width="max-w-xl"
      phoneBack="난 묶음"
      form
      saving={mutation.isPending}
      error={
        !context.adjustable
          ? "이 묶음은 실사 수량을 조정할 수 없습니다."
          : (validation ?? mutation.error?.message)
      }
      actions={
        stale ? (
          <Button onClick={onRefresh}>현재 장부 다시 확인 · 입력 초기화</Button>
        ) : (
          <Button
            form={formId}
            type="submit"
            disabled={mutation.isPending || blocked}
          >
            {mutation.isPending ? "반영 중" : "실사 수량 반영"}
          </Button>
        )
      }
      onClose={onClose}
    >
      <form id={formId} onSubmit={submit}>
        <fieldset disabled={mutation.isPending || blocked} className="min-w-0">
          <CardFields>
            <CardRow>
              <FormField label="확인 수량" required>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={quantity}
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => setQuantity(event.target.value)}
                />
              </FormField>
              <FormField label="실사 사유" required>
                <Textarea
                  required
                  maxLength={1000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </FormField>
            </CardRow>
          </CardFields>
          <DialogNotice>
            원인을 모르면 ‘실사 차이, 원인 미확인’으로 적으세요. 폐기나 증식으로
            자동 분류하지 않습니다.
          </DialogNotice>
          <CardFields>
            <CardRow>
              <FormField label="확인자">
                <Input
                  maxLength={100}
                  value={worker}
                  onChange={(event) => setWorker(event.target.value)}
                />
              </FormField>
              <FormField label="메모">
                <Input
                  maxLength={1000}
                  value={memo}
                  onChange={(event) => setMemo(event.target.value)}
                />
              </FormField>
            </CardRow>
          </CardFields>
        </fieldset>
      </form>
      <DialogNotice>
        지금 확인한 수량만 반영합니다. 과거 작업·손실·위치·상태는 변경하지
        않습니다.
      </DialogNotice>
      <StockCountHistory groupId={groupId} />
    </DialogFrame>
  );
}

function StockCountHistory({ groupId }: { groupId: number }) {
  const history = useQuery({
    queryKey: farmQueryKeys.orchidGroups.stockCounts(groupId, 0, 20),
    queryFn: ({ signal }) => getStockCounts(groupId, signal),
  });
  return (
    <DialogSection
      title="최근 실사 기록 · 최대 20건"
      action={
        history.isError ? (
          <Button
            variant="link"
            size="sm"
            onClick={() => void history.refetch()}
          >
            다시 조회
          </Button>
        ) : null
      }
    >
      {history.isError ? (
        <DialogNotice tone="bad">{history.error.message}</DialogNotice>
      ) : history.isPending ? (
        <DialogNotice>조회 중</DialogNotice>
      ) : history.data.content.length === 0 ? (
        <DialogNotice>실사 기록 없음</DialogNotice>
      ) : (
        <DialogTable>
          <thead>
            <tr>
              <RowNoHead />
              <th>업무일</th>
              <th className="text-right">장부 → 실사</th>
              <th className="text-right">차이</th>
              <th>사유</th>
            </tr>
          </thead>
          <tbody>
            {history.data.content.map((event, index) => (
              <tr key={event.idempotencyKey}>
                <RowNo index={index} />
                <td className="whitespace-nowrap">{event.countedDate}</td>
                <td className="text-right whitespace-nowrap">
                  {event.beforeQuantity} → {event.actualQuantity}
                </td>
                <td className="text-right font-semibold">
                  {signed(event.difference ?? 0)}
                </td>
                <td className="py-1">
                  {event.reason}
                  {event.worker || event.memo ? (
                    <span className="block text-meta text-muted-foreground">
                      {[event.worker, event.memo].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </DialogTable>
      )}
    </DialogSection>
  );
}

function signed(difference: number) {
  return `${difference > 0 ? "+" : ""}${difference}분`;
}
