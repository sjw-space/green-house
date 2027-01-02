import type { UseQueryResult } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import {
  DialogFrameLayout,
  DialogList,
  DialogNotice,
  DialogSection,
  type DialogFrameLayoutProps,
} from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import type {
  DirectReturnArrivalState,
  DirectPendingReturn,
  DirectReturnArrival,
  DirectArrivalCancellationPayload,
} from "../../api/directChangeTypes";

const rowClass = "flex items-start justify-between gap-3";
const rowButtonClass = "shrink-0 max-lg:h-11";

export function DirectReturnArrivalsPanel({
  query,
  page,
  blocked,
  onPage,
  onArrival,
  onCancel,
}: {
  query: UseQueryResult<DirectReturnArrivalState, Error>;
  page: number;
  blocked: boolean;
  onPage: (page: number) => void;
  onArrival: (pending: DirectPendingReturn) => void;
  onCancel: (arrival: DirectReturnArrival) => void;
}) {
  const data = query.data;
  if (query.isPending)
    return (
      <DialogNotice>
        <p role="status">반품 도착을 불러오는 중입니다.</p>
      </DialogNotice>
    );
  if (!data) return null;
  return (
    <>
      <DialogSection title="반품 도착 대기">
        {data.pendingReturns.length === 0 ? (
          <DialogNotice>등록된 반품이 없습니다.</DialogNotice>
        ) : (
          <DialogList>
            {data.pendingReturns.map((pending) => (
              <li key={pending.returnChangeId} className={rowClass}>
                <span className="min-w-0">
                  {pending.itemName} · 반품 #{pending.returnChangeId} · 도착
                  대기 {pending.pendingQuantity.toLocaleString()}분
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={rowButtonClass}
                  disabled={blocked || !pending.arrivalAllowed}
                  onClick={() => onArrival(pending)}
                >
                  실제 도착 등록
                </Button>
              </li>
            ))}
          </DialogList>
        )}
      </DialogSection>
      <DialogSection
        title="실제 도착 이력"
        action={
          <HistoryPages
            label="반품 도착 이력 페이지"
            page={page}
            pageCount={data.history.totalPages}
            busy={query.isFetching}
            onPage={onPage}
          />
        }
      >
        {data.history.content.length === 0 ? (
          <DialogNotice>기록된 실제 도착이 없습니다.</DialogNotice>
        ) : (
          <DialogList>
            {data.history.content.map((arrival) => (
              <li key={arrival.id} className={rowClass}>
                <div className="min-w-0">
                  <p>
                    {arrival.arrivalDate} · 반품 #{arrival.returnChangeId} ·{" "}
                    {arrival.quantity.toLocaleString()}분
                    {arrival.canceledAt ? " · 도착 취소됨" : ""}
                  </p>
                  <p className="text-meta text-muted-foreground">
                    {arrival.recordOnly
                      ? "재고 반영 없이 기록만 등록"
                      : `생성 난 묶음 #${arrival.orchidGroupId}`}
                  </p>
                  {arrival.cancellationReason ? (
                    <p className="text-meta">
                      취소 사유: {arrival.cancellationReason}
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={rowButtonClass}
                  disabled={blocked || !arrival.cancellationAllowed}
                  onClick={() => onCancel(arrival)}
                >
                  도착 취소 정정
                </Button>
              </li>
            ))}
          </DialogList>
        )}
      </DialogSection>
    </>
  );
}

/** `이전 1 / 3 다음` at the end of a section's title line. Nothing for a single page. */
export function HistoryPages({
  label,
  page,
  pageCount,
  busy = false,
  onPage,
}: {
  label: string;
  page: number;
  pageCount: number;
  busy?: boolean;
  onPage: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label={label} className="flex items-center gap-1 text-meta">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={page <= 0 || busy}
        onClick={() => onPage(page - 1)}
      >
        이전
      </Button>
      <span className="tabular-nums">
        {page + 1} / {pageCount}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={page + 1 >= pageCount || busy}
        onClick={() => onPage(page + 1)}
      >
        다음
      </Button>
    </nav>
  );
}

export function DirectArrivalCancelForm({
  frame,
  arrival,
  saving,
  blocked,
  error,
  onSubmit,
}: {
  frame: DialogFrameLayoutProps;
  arrival: DirectReturnArrival;
  saving: boolean;
  blocked: boolean;
  error?: string;
  onSubmit: (payload: DirectArrivalCancellationPayload) => Promise<void>;
}) {
  const formId = useId();
  const { businessDate } = useRuntimeContext();
  const [date, setDate] = useState(businessDate);
  const [reason, setReason] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked || saving) return;
    try {
      await onSubmit({ correctionDate: date, reason: reason.trim() });
    } catch {
      /* Hook retains uncertain input. */
    }
  }
  return (
    <DialogFrameLayout
      {...frame}
      saving={saving}
      error={error}
      actions={
        <Button form={formId} type="submit" disabled={saving || blocked}>
          {saving ? "저장 중" : "도착 취소 저장"}
        </Button>
      }
    >
      <form id={formId} onSubmit={(event) => void submit(event)}>
        <DialogSection
          title={`도착 취소 정정 · 도착 #${arrival.id} · ${arrival.quantity.toLocaleString()}분`}
        >
          <DialogNotice tone="warning">
            {arrival.recordOnly
              ? "도착 기록만 취소합니다."
              : "새 묶음의 재고 효과도 취소합니다. 후속 사용을 먼저 정정해야 합니다."}
          </DialogNotice>
          <fieldset disabled={saving || blocked} className="min-w-0">
            <CardFields>
              <CardRow>
                <FormField label="정정일">
                  <Input
                    autoFocus
                    required
                    type="date"
                    min={arrival.arrivalDate}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </FormField>
                <FormField label="도착 취소 사유" required>
                  <Input
                    required
                    maxLength={1000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </FormField>
              </CardRow>
            </CardFields>
          </fieldset>
        </DialogSection>
      </form>
    </DialogFrameLayout>
  );
}
