import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DetailActionButton } from "@/shared/ui/DetailCard";
import type { Route } from "next";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import {
  DialogFrameLayout,
  DialogList,
  DialogNotice,
  DialogSection,
  DialogTable,
  DialogWindow,
  RowNo,
  RowNoHead,
  type DialogFrameLayoutProps,
} from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { FilterTabs } from "@/shared/ui/FilterTabs";
import type {
  DirectPendingReturn,
  DirectReturnArrival,
  DirectChangeHistory,
  DirectSaleChangeState,
  DirectPricePortion,
} from "../../api/directChangeTypes";
import { useDirectSaleChanges } from "../../model/useDirectSaleChanges";
import type { DirectChangeInput } from "../../lib/directChangeRequests";

import { SalesReturnArrivalForm } from "../SalesReturnArrivalForm";
import {
  DirectReturnArrivalsPanel,
  DirectArrivalCancelForm,
  HistoryPages,
} from "./DirectReturnArrivalsPanel";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { Button } from "@/shared/ui/primitives/button";

const labels: Record<DirectChangeInput["operation"], string> = {
  PRICE_ADJUSTMENT: "가격 조정",
  RETURN: "반품",
  CANCEL: "처리 취소",
  ARRIVAL: "농장 도착",
  ARRIVAL_CANCEL: "도착 취소 정정",
};
type Action =
  | { type: "PRICE_ADJUSTMENT" | "RETURN" }
  | { type: "CANCEL"; change: DirectChangeHistory };

export function useDirectSaleChangeActions(
  documentId: number | null,
  partnerName: string,
) {
  const params = useSearchParams();
  const router = useRouter();
  const rawPage = Number(params.get("changePage") ?? "0");
  const page =
    Number.isSafeInteger(rawPage) && rawPage >= 0 && rawPage <= 2147483647
      ? rawPage
      : 0;
  const arrivalPageRaw = Number(params.get("returnArrivalPage") ?? "0");
  const arrivalPage =
    Number.isSafeInteger(arrivalPageRaw) &&
    arrivalPageRaw >= 0 &&
    arrivalPageRaw <= 2147483647
      ? arrivalPageRaw
      : 0;
  const changes = useDirectSaleChanges(
    documentId ?? 0,
    page,
    documentId != null,
    arrivalPage,
  );
  const [action, setAction] = useState<
    | Action
    | { type: "HISTORY" }
    | { type: "ARRIVALS" }
    | { type: "ARRIVAL"; returned: DirectPendingReturn }
    | { type: "ARRIVAL_CANCEL"; arrival: DirectReturnArrival }
    | null
  >(null);
  const trigger = useRef<HTMLElement | null>(null);
  const header = useRef<HTMLElement | null>(null);
  function open(next: Action | { type: "HISTORY" }) {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement) {
      trigger.current = focused;
      header.current = focused.closest("header, [data-detail-actions]");
    }
    setAction(next);
  }
  function restoreFocus() {
    const visible = (element: HTMLElement) =>
      element.isConnected &&
      !element.closest('[aria-hidden="true"]') &&
      element.getClientRects().length > 0;
    const original = trigger.current;
    const fallback = Array.from(
      header.current?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find(visible);
    (original && visible(original) ? original : fallback)?.focus();
  }
  function goPage(next: number, key = "changePage") {
    const query = new URLSearchParams(params.toString());
    if (next === 0) query.delete(key);
    else query.set(key, String(next));
    router.replace(`/sales/slips?${query}` as Route, { scroll: false });
  }
  const data = changes.query.data;
  const canAdjust = data?.availableTypes.includes("PRICE_ADJUSTMENT") === true;
  const canReturn = data?.availableTypes.includes("RETURN") === true;
  const canOpen =
    documentId != null &&
    (canAdjust ||
      canReturn ||
      !!changes.pending ||
      !!changes.query.error ||
      (data?.history.totalElements ?? 0) > 0);
  const actions = canOpen ? (
    <DetailActionButton
      disabled={changes.saving}
      onClick={() =>
        open(
          canAdjust && !changes.pending
            ? { type: "PRICE_ADJUSTMENT" }
            : { type: "HISTORY" },
        )
      }
    >
      가격 조정 및 반품
    </DetailActionButton>
  ) : null;
  const toArrivals = () => setAction({ type: "ARRIVALS" });
  const toHistory = () => setAction({ type: "HISTORY" });
  const atArrivals =
    action?.type === "ARRIVALS" ||
    action?.type === "ARRIVAL" ||
    action?.type === "ARRIVAL_CANCEL";
  const busy = changes.saving || !!changes.pending;
  const frame: DialogFrameLayoutProps | null = action && {
    title: "가격 조정 및 반품",
    context: `전표 #${documentId} · ${partnerName}`,
    intro: atArrivals
      ? "반품의 농장 도착과 재고 반영을 별도로 기록합니다."
      : action.type === "HISTORY"
        ? "현재 가격별 수량과 가격 조정·반품·취소 기록을 확인합니다."
        : action.type === "RETURN"
          ? "반품 수량과 금액을 기록합니다. 실제 농장 도착·재고 반영·환불은 별도 처리입니다."
          : action.type === "CANCEL"
            ? "원기록을 보존하고 취소 이력을 추가합니다."
            : "원품목은 유지하고 선택한 수량의 단가를 조정합니다.",
    phoneBack:
      action.type === "CANCEL"
        ? "변경 이력"
        : atArrivals && action.type !== "ARRIVALS"
          ? "농장 도착"
          : "전표 상세",
    saving: changes.saving,
    // `취소` would say that the request without an answer is taken back.
    closeLabel:
      changes.pending &&
      !changes.saving &&
      (action.type === "PRICE_ADJUSTMENT" || action.type === "RETURN")
        ? "닫기"
        : undefined,
    tabs: (
      <FilterTabs
        label="가격 조정 및 반품 메뉴"
        value={
          atArrivals
            ? "ARRIVALS"
            : action.type === "CANCEL"
              ? "HISTORY"
              : action.type
        }
        disabled={changes.saving}
        options={[
          {
            value: "PRICE_ADJUSTMENT",
            label: "가격 조정",
            disabled: !canAdjust || busy,
          },
          { value: "RETURN", label: "반품 등록", disabled: !canReturn || busy },
          { value: "HISTORY", label: "변경 이력" },
          { value: "ARRIVALS", label: "농장 도착" },
        ]}
        onChange={(type) => setAction({ type })}
      />
    ),
  };
  const dialogs =
    action && frame ? (
      <DialogWindow
        title={frame.title}
        context={frame.context}
        phoneBack={frame.phoneBack}
        width="max-w-3xl"
        // A request without an answer keeps its input, to be sent again.
        form={!changes.pending}
        saving={changes.saving}
        returnFocus={restoreFocus}
        onStepBack={
          action.type === "CANCEL"
            ? toHistory
            : action.type === "ARRIVAL" || action.type === "ARRIVAL_CANCEL"
              ? toArrivals
              : undefined
        }
        onClose={() => setAction(null)}
      >
        {action.type === "ARRIVAL" ? (
          <SalesReturnArrivalForm
            frame={frame}
            pendingQuantity={action.returned.pendingQuantity}
            saving={changes.saving}
            blocked={!!changes.pending}
            onSubmit={async (payload) => {
              await changes.submit({
                operation: "ARRIVAL",
                returnId: action.returned.returnChangeId,
                payload,
              });
              toArrivals();
            }}
          />
        ) : action.type === "ARRIVAL_CANCEL" ? (
          <DirectArrivalCancelForm
            frame={frame}
            arrival={action.arrival}
            saving={changes.saving}
            blocked={!!changes.pending}
            error={changes.error?.message}
            onSubmit={async (payload) => {
              await changes.submit({
                operation: "ARRIVAL_CANCEL",
                arrivalId: action.arrival.id,
                payload,
              });
              toArrivals();
            }}
          />
        ) : action.type === "ARRIVALS" ? (
          <DialogFrameLayout
            {...frame}
            error={
              changes.error?.message ??
              (changes.arrivals.error ? (
                <RetryMessage
                  message={changes.arrivals.error.message}
                  label="다시 조회"
                  onRetry={() => void changes.arrivals.refetch()}
                />
              ) : null)
            }
          >
            {changes.pending ? (
              <PendingRequest
                message="완료 여부를 확인하지 못한 요청이 있습니다."
                label="이전 요청 다시 확인"
                saving={changes.saving}
                onRetry={() => void changes.retry().catch(() => undefined)}
              />
            ) : null}
            <DirectReturnArrivalsPanel
              query={changes.arrivals}
              page={arrivalPage}
              blocked={busy || changes.arrivals.isFetching}
              onPage={(next) => goPage(next, "returnArrivalPage")}
              onArrival={(returned) => setAction({ type: "ARRIVAL", returned })}
              onCancel={(arrival) =>
                setAction({ type: "ARRIVAL_CANCEL", arrival })
              }
            />
          </DialogFrameLayout>
        ) : action.type === "HISTORY" || !data ? (
          <DialogFrameLayout
            {...frame}
            facts={
              data && [
                {
                  label: "원판매 금액",
                  value: `${data.originalAmount.toLocaleString()}원`,
                },
                {
                  label: "현재 거래금액",
                  value: `${data.currentAmount.toLocaleString()}원`,
                },
              ]
            }
            error={
              changes.query.error ? (
                <RetryMessage
                  message={changes.query.error.message}
                  label="다시 불러오기"
                  onRetry={() => void changes.query.refetch()}
                />
              ) : (
                changes.error?.message
              )
            }
          >
            {changes.query.isPending ? (
              <p
                role="status"
                className="py-6 text-center text-sm text-muted-foreground"
              >
                가격 조정·반품을 불러오는 중입니다.
              </p>
            ) : null}
            {changes.pending ? (
              <PendingRequest
                message={`이전 ${labels[changes.pending.operation]} 요청의 결과를 확인해야 합니다. 원래 입력으로 다시 확인합니다.`}
                label="요청 결과 확인"
                saving={changes.saving}
                onRetry={() => void changes.retry().catch(() => undefined)}
              />
            ) : null}
            {data ? (
              <DirectSaleHistory
                data={data}
                page={page}
                blocked={busy}
                onPage={goPage}
                onCancel={(change) => setAction({ type: "CANCEL", change })}
              />
            ) : null}
          </DialogFrameLayout>
        ) : (
          <DirectSaleChangeForm
            key={
              action.type === "CANCEL"
                ? `cancel-${action.change.id}`
                : action.type
            }
            frame={frame}
            action={action}
            portions={data.portions}
            saving={changes.saving}
            blocked={!!changes.pending}
            error={changes.error?.message}
            onSubmit={async (input) => {
              await changes.submit(input);
              toHistory();
            }}
          />
        )}
      </DialogWindow>
    ) : null;
  return { actions, dialogs, priceQuery: changes.query };
}

function RetryMessage({
  message,
  label,
  onRetry,
}: {
  message: string;
  label: string;
  onRetry: () => void;
}) {
  return (
    <>
      {message}{" "}
      <button
        type="button"
        className="font-semibold underline"
        onClick={onRetry}
      >
        {label}
      </button>
    </>
  );
}

function PendingRequest({
  message,
  label,
  saving,
  onRetry,
}: {
  message: string;
  label: string;
  saving: boolean;
  onRetry: () => void;
}) {
  return (
    <DialogNotice tone="warning">
      <div
        role="status"
        className="flex items-center justify-between gap-3 max-lg:flex-col max-lg:items-stretch"
      >
        <p className="min-w-0">{message}</p>
        <Button
          type="button"
          variant="outline"
          className="max-lg:h-11"
          disabled={saving}
          onClick={onRetry}
        >
          {label}
        </Button>
      </div>
    </DialogNotice>
  );
}

function DirectSaleHistory({
  data,
  page,
  blocked,
  onPage,
  onCancel,
}: {
  data: DirectSaleChangeState;
  page: number;
  blocked: boolean;
  onPage: (page: number) => void;
  onCancel: (change: DirectChangeHistory) => void;
}) {
  const source = (portion: DirectPricePortion) =>
    portion.sourceChangeId == null
      ? "원가격"
      : `조정 #${portion.sourceChangeId}`;
  return (
    <>
      <DialogSection title="현재 가격 구성">
        {/* Phones: five number columns run together, so one card per line. */}
        <DialogList className="lg:hidden">
          {data.portions.map((portion) => (
            <li key={portionKey(portion)}>
              <p className="flex justify-between gap-3">
                <span className="min-w-0 font-semibold">
                  {portion.itemName}
                  {portion.spec ? ` · ${portion.spec}` : ""}
                </span>
                <span className="shrink-0 text-meta text-muted-foreground">
                  {source(portion)}
                </span>
              </p>
              <p className="mt-0.5 flex flex-wrap justify-end gap-x-1.5 tabular-nums">
                <span className="whitespace-nowrap">
                  {portion.quantity.toLocaleString()} ×{" "}
                  {portion.unitPrice.toLocaleString()} =
                </span>
                <strong className="whitespace-nowrap">
                  {portion.amount.toLocaleString()}원
                </strong>
              </p>
            </li>
          ))}
        </DialogList>
        {data.portions.length === 0 ? (
          <DialogNotice>표시할 가격 구간이 없습니다.</DialogNotice>
        ) : (
          <div className="max-lg:hidden">
            <DialogTable>
              <thead>
                <tr>
                  <RowNoHead />
                  <th>품목</th>
                  <th>가격 구간</th>
                  <th className="text-right">수량</th>
                  <th className="text-right">단가</th>
                  <th className="text-right">금액</th>
                </tr>
              </thead>
              <tbody>
                {data.portions.map((portion, index) => (
                  <tr key={portionKey(portion)}>
                    <RowNo index={index} />
                    <td>
                      {portion.itemName}
                      {portion.spec ? ` · ${portion.spec}` : ""}
                    </td>
                    <td>{source(portion)}</td>
                    <td className="text-right">
                      {portion.quantity.toLocaleString()}
                    </td>
                    <td className="text-right">
                      {portion.unitPrice.toLocaleString()}
                    </td>
                    <td className="text-right">
                      {portion.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DialogTable>
          </div>
        )}
      </DialogSection>
      <DialogSection
        title="처리 기록"
        action={
          <HistoryPages
            label="처리 기록 페이지"
            page={page}
            pageCount={data.history.totalPages}
            onPage={onPage}
          />
        }
      >
        {data.history.content.length === 0 ? (
          <DialogNotice>가격 조정·반품 이력이 없습니다.</DialogNotice>
        ) : (
          <DialogList>
            {data.history.content.map((change) => (
              <li
                key={change.id}
                className="flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p>
                    <strong>
                      {labels[change.type]} #{change.id}
                      {change.canceled ? " · 취소됨" : ""}
                    </strong>{" "}
                    <span className="text-meta text-muted-foreground">
                      {change.changeDate}
                    </span>
                  </p>
                  <p>
                    {change.itemName} · {change.quantity}개
                    {change.type === "PRICE_ADJUSTMENT"
                      ? ` · ${change.previousUnitPrice.toLocaleString()}원 → ${change.nextUnitPrice.toLocaleString()}원`
                      : ""}{" "}
                    · {change.amountDelta > 0 ? "+" : ""}
                    {change.amountDelta.toLocaleString()}원
                  </p>
                  <p className="text-meta text-muted-foreground">
                    {change.reason}
                    {change.canceledChangeId == null
                      ? ""
                      : ` · 원이력 #${change.canceledChangeId}`}
                  </p>
                </div>
                {change.cancelAllowed ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 max-lg:h-11"
                    disabled={blocked}
                    onClick={() => onCancel(change)}
                  >
                    처리 취소
                  </Button>
                ) : null}
              </li>
            ))}
          </DialogList>
        )}
      </DialogSection>
      {/* TODO: 수납 비활성화 — 전표 등록 마무리 후 연결 예정. 실제 환불 처리와 수납 이력은 노출하지 않는다. */}
      <DialogNotice>
        전표 품목에서도 현재 가격 구성을 확인할 수 있습니다. 원판매 기록은
        보존됩니다.
      </DialogNotice>
    </>
  );
}

function portionKey(portion: DirectPricePortion) {
  return `${portion.itemId}:${portion.sourceChangeId ?? "original"}`;
}

function DirectSaleChangeForm({
  frame,
  action,
  portions,
  saving,
  blocked,
  error,
  onSubmit,
}: {
  frame: DialogFrameLayoutProps;
  action: Action;
  portions: DirectPricePortion[];
  saving: boolean;
  blocked: boolean;
  error?: string;
  onSubmit: (input: DirectChangeInput) => Promise<void>;
}) {
  const formId = useId();
  const { businessDate } = useRuntimeContext();
  const [selected, setSelected] = useState(
    portions[0] ? portionKey(portions[0]) : "",
  );
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [date, setDate] = useState(businessDate);
  const [reason, setReason] = useState("");
  const portion = portions.find((value) => portionKey(value) === selected);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || blocked) return;
    const payload = { changeDate: date, reason: reason.trim() };
    try {
      if (action.type === "CANCEL")
        await onSubmit({
          operation: "CANCEL",
          changeId: action.change.id,
          payload,
        });
      else if (portion)
        await onSubmit({
          operation: action.type,
          payload: {
            ...payload,
            itemId: portion.itemId,
            sourceChangeId: portion.sourceChangeId ?? undefined,
            quantity: Number(quantity),
            unitPrice:
              action.type === "PRICE_ADJUSTMENT"
                ? Number(unitPrice)
                : undefined,
          },
        });
    } catch {
      /* The hook retains uncertain requests and exposes server errors. */
    }
  }
  const dateField = (
    <FormField label="처리일">
      <Input
        type="date"
        autoFocus={action.type === "CANCEL"}
        required
        value={date}
        onChange={(event) => setDate(event.target.value)}
      />
    </FormField>
  );
  const fields = (
    <>
      {action.type === "CANCEL" ? null : (
        <CardFields>
          <CardRow>
            <FormField label="품목">
              <NativeSelect
                aria-label="품목 · 가격 구간"
                value={selected}
                onChange={(event) => {
                  setSelected(event.target.value);
                  setQuantity("1");
                }}
                required
              >
                {portions.map((value) => (
                  <option key={portionKey(value)} value={portionKey(value)}>
                    {value.itemName}
                    {value.spec ? ` · ${value.spec}` : ""} ·{" "}
                    {value.sourceChangeId == null
                      ? "원가격"
                      : `조정 #${value.sourceChangeId}`}{" "}
                    · {value.unitPrice.toLocaleString()}원 · {value.quantity}개
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </CardRow>
          <CardRow columns={2}>
            <FormField
              label={action.type === "RETURN" ? "반품 수량" : "조정 수량"}
            >
              <Input
                type="number"
                min="1"
                max={portion?.quantity}
                step="1"
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </FormField>
            {action.type === "PRICE_ADJUSTMENT" ? (
              <FormField label="변경 단가" required>
                <Input
                  type="number"
                  min="0"
                  max="2147483647"
                  step="1"
                  required
                  value={unitPrice}
                  onChange={(event) => setUnitPrice(event.target.value)}
                />
              </FormField>
            ) : (
              dateField
            )}
          </CardRow>
        </CardFields>
      )}
      <CardFields>
        <CardRow>
          {action.type === "RETURN" ? null : dateField}
          <FormField label="사유" required>
            <Input
              required
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>
        </CardRow>
      </CardFields>
    </>
  );
  return (
    <DialogFrameLayout
      {...frame}
      saving={saving}
      error={error}
      actions={
        <Button form={formId} type="submit" disabled={saving || blocked}>
          {saving ? "저장 중" : "기록"}
        </Button>
      }
    >
      <form id={formId} onSubmit={(event) => void submit(event)}>
        {blocked ? (
          <DialogNotice tone="warning">
            변경 이력에서 이전 요청의 결과를 확인하세요.
          </DialogNotice>
        ) : null}
        <fieldset disabled={saving || blocked} className="min-w-0">
          {action.type === "CANCEL" ? (
            <DialogSection
              title={`처리 취소 · ${action.change.itemName} · ${labels[action.change.type]} #${action.change.id}`}
            >
              {fields}
            </DialogSection>
          ) : (
            fields
          )}
        </fieldset>
      </form>
    </DialogFrameLayout>
  );
}
