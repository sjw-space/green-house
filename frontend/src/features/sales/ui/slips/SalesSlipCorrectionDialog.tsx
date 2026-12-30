"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import type { SalesSlip } from "@/entities/farm/types";
import type { components } from "@/shared/api/generated/openapi";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { FormField } from "@/shared/ui/FormField";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import {
  emptySlipCorrectionRow,
  isStaleSlip,
  itemLabel,
  keptRows,
  saleDateLabel,
  slipBlockerCards,
  slipCorrectionDraft,
  slipCorrectionInput,
  slipIssueMessage,
  slipLockNotes,
  STALE_SLIP_CARD,
  type SlipCorrectionInput,
  type SlipCorrectionRow,
} from "../../lib/slipCorrection";
import {
  BlockerCards,
  Change,
  ChangesSection,
  correctionInput,
  DialogFrame,
  ReasonField,
} from "../common/CorrectionDialogParts";
import { SalesRecordedVarietySelect } from "./SalesRecordedVarietySelect";
import { useSalesSlipPhoto } from "./SalesSlipPhotoPreview";
import { SalesSlipPhotoViewer } from "./SalesSlipPhotoViewer";
import {
  correctSalesSlip,
  slipCorrectionPreviewOptions,
  slipCorrectionStateOptions,
  type SlipCorrectionPreview,
} from "./salesSlipCorrectionQueries";

type Props = {
  salesSlip: SalesSlip;
  onSaved: (salesSlip: SalesSlip) => void;
  /** Reads the slip again after someone else changed it. */
  onRefresh: () => void;
  onClose: () => void;
  onRestoreFocus: () => void;
};
type State = components["schemas"]["SalesSlipCorrectionStateResponse"];

/** 완료한 전표의 정정. 막힌 전표면 이유와 먼저 할 일을 보여준다. */
export function SalesSlipCorrectionDialog({ salesSlip, ...props }: Props) {
  // The values the person started from. A newer slip arriving behind the window must not pass
  // for them: the server refuses the older count instead.
  const [opened] = useState(salesSlip);
  const state = useQuery(slipCorrectionStateOptions(opened.id));
  const cards = state.data
    ? state.data.correctionCount !== opened.correctionCount
      ? [STALE_SLIP_CARD]
      : slipBlockerCards(state.data.blockers)
    : [];
  if (!state.data || cards.length)
    return (
      <DialogFrame
        eyebrow={
          cards.length ? "막힌 이유와 먼저 할 일을 알려줍니다" : eyebrow(opened)
        }
        title={cards.length ? "지금은 고칠 수 없습니다" : "전표 정정"}
        onClose={props.onClose}
        onRestoreFocus={props.onRestoreFocus}
      >
        {cards.length ? (
          <BlockerCards cards={cards} onRefresh={props.onRefresh} />
        ) : state.error ? (
          <InlineError>{state.error.message}</InlineError>
        ) : (
          <p role="status" className="py-6 text-center text-sm">
            고칠 수 있는 내용을 확인하고 있습니다.
          </p>
        )}
      </DialogFrame>
    );
  return (
    <CorrectionForm
      salesSlip={opened}
      state={state.data}
      onRejected={() => void state.refetch()}
      {...props}
    />
  );
}

function eyebrow(slip: SalesSlip) {
  return `전표 #${slip.id} · ${slip.salesType === "AUCTION" ? "경매" : "일반 판매"} · ${slip.partner.name}`;
}

function CorrectionForm({
  salesSlip,
  state,
  onSaved,
  onRejected,
  onRefresh,
  onClose,
  onRestoreFocus,
}: Props & { state: State; onRejected: () => void }) {
  const formId = useId();
  const addedRows = useRef(0);
  const auction = salesSlip.salesType === "AUCTION";
  const [original] = useState(() => slipCorrectionDraft(salesSlip));
  const [draft, setDraft] = useState(original);
  const [reason, setReason] = useState("");
  const input = slipCorrectionInput(draft, salesSlip);
  const changed = JSON.stringify(draft) !== JSON.stringify(original);
  const preview = useQuery({
    ...slipCorrectionPreviewOptions(salesSlip.id, changed ? input : undefined),
    placeholderData: keepPreviousData,
  });
  const save = useMutation({
    mutationFn: (correction: SlipCorrectionInput) =>
      correctSalesSlip(salesSlip.id, { correction, reason: reason.trim() }),
    onSuccess: onSaved,
    onError: () => {
      onRejected();
      void preview.refetch();
    },
  });
  const { info, hasPhoto, photo } = useSalesSlipPhoto(salesSlip.id, true);

  const answered = changed && input != null ? preview.data : undefined;
  const cards = [save.error, preview.error].some(isStaleSlip)
    ? [STALE_SLIP_CARD]
    : slipBlockerCards(answered?.blockers);
  if (cards.length)
    return (
      <DialogFrame
        eyebrow="막힌 이유와 먼저 할 일을 알려줍니다"
        title="지금은 고칠 수 없습니다"
        onClose={onClose}
        onRestoreFocus={onRestoreFocus}
      >
        <BlockerCards cards={cards} onRefresh={onRefresh} />
      </DialogFrame>
    );

  const issues = answered?.issues ?? [];
  // Until the server has answered for these values, saving would skip what the person sees.
  const checked =
    answered != null &&
    preview.isSuccess &&
    !preview.isPlaceholderData &&
    issues.length === 0 &&
    (answered.changes?.length ?? 0) > 0;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (input && checked && reason.trim()) save.mutate(input);
  }
  function updateRow(key: string, values: Partial<SlipCorrectionRow>) {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.key === key ? { ...row, ...values } : row,
      ),
    }));
  }
  function removeRow(row: SlipCorrectionRow) {
    if (row.itemId != null) updateRow(row.key, { removed: true });
    else
      setDraft((current) => ({
        ...current,
        rows: current.rows.filter(({ key }) => key !== row.key),
      }));
  }
  function addRow() {
    addedRows.current += 1;
    const row = emptySlipCorrectionRow(`new-${addedRows.current}`);
    setDraft((current) => ({ ...current, rows: [...current.rows, row] }));
  }

  const dateChanged = draft.saleDate !== original.saleDate;
  const showPhoto = hasPhoto || info.isPending;
  return (
    <DialogFrame
      eyebrow={eyebrow(salesSlip)}
      title="전표 정정"
      form
      width={showPhoto ? "max-w-7xl" : "max-w-4xl"}
      phoneBack="전표 상세"
      footerNote={auction ? "연결된 수량보다 적게는 못 줄입니다" : undefined}
      saving={save.isPending}
      onClose={onClose}
      onRestoreFocus={onRestoreFocus}
      actions={
        <Button
          type="submit"
          form={formId}
          disabled={!checked || !reason.trim() || save.isPending}
        >
          정정 저장
        </Button>
      }
    >
      <div
        className={
          showPhoto
            ? "grid gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]"
            : undefined
        }
      >
        {showPhoto && (
          <div className="lg:sticky lg:top-0 lg:self-start">
            {photo.data ? (
              <SalesSlipPhotoViewer
                src={`data:${photo.data.contentType};base64,${photo.data.contentBase64}`}
                alt="전표에 첨부된 사진"
                title={`전표 #${salesSlip.id} 사진`}
                className="h-auto max-h-[60dvh] w-full object-contain max-lg:max-h-60"
              />
            ) : (
              <p role="status" className="py-10 text-center text-sm">
                {photo.isError
                  ? "사진을 불러오지 못했습니다."
                  : "사진을 불러오는 중입니다."}
              </p>
            )}
          </div>
        )}
        <form id={formId} className="min-w-0 space-y-4" onSubmit={submit}>
          {!auction && (
            <p className="rounded-md bg-info-soft px-3.5 py-3 text-sm font-semibold text-info">
              입력을 잘못한 것을 고칠 때 씁니다. 실제로 값을 깎았거나
              돌려받았다면 가격 조정이나 반품을 쓰세요.
            </p>
          )}
          <div className="grid max-w-xl grid-cols-2 gap-3">
            <FormField
              label={saleDateLabel(salesSlip.salesType)}
              required
              hint={
                dateChanged && (
                  <Before>{formatShortDate(original.saleDate)}</Before>
                )
              }
            >
              <input
                type="date"
                required
                className={`${correctionInput} ${dateChanged ? changedInput : ""} disabled:bg-muted`}
                disabled={state.dateLock != null}
                value={draft.saleDate}
                onChange={(event) =>
                  setDraft({ ...draft, saleDate: event.target.value })
                }
              />
            </FormField>
            <div className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-foreground-subtle">
              {auction ? "경매장" : "거래처"}
              <p className="flex h-10 items-center truncate rounded-md bg-muted px-3 text-sm font-normal text-foreground">
                {salesSlip.partner.name}
              </p>
            </div>
          </div>
          <CorrectionTable
            salesSlip={salesSlip}
            state={state}
            original={original.rows}
            rows={draft.rows}
            canRemove={keptRows(draft).length > 1}
            amounts={answered?.effect?.amounts ?? []}
            onUpdate={updateRow}
            onRemove={removeRow}
          />
          {auction && state.addLock == null && (
            <Button type="button" variant="outline" onClick={addRow}>
              품목 추가
            </Button>
          )}
          {slipLockNotes(state).map((note) => (
            <p key={note} className="text-sm text-muted-foreground">
              {note}
            </p>
          ))}
          <ReasonField
            label="정정 사유"
            hint="정정 이력에 남습니다. 인쇄되지 않습니다."
            value={reason}
            onChange={setReason}
          />
          {!changed ? null : input == null ? (
            <p className="text-sm text-muted-foreground">
              {auction ? "품종과 수량을" : "수량과 단가를"} 모두 바르게 입력하면
              바뀌는 내용을 볼 수 있습니다.
            </p>
          ) : issues.length > 0 ? (
            <InlineError>
              {issues.map((issue, index) => (
                <span key={index} className="block">
                  {slipIssueMessage(issue, draft)}
                </span>
              ))}
            </InlineError>
          ) : preview.error ? null : (
            <ChangesSection
              title="저장하면 이렇게 바뀝니다"
              loading={preview.isPending || preview.isPlaceholderData}
            >
              {answered && <Effects salesSlip={salesSlip} preview={answered} />}
            </ChangesSection>
          )}
          <InlineError>
            {save.error?.message ??
              (changed && input ? preview.error?.message : undefined)}
          </InlineError>
        </form>
      </div>
    </DialogFrame>
  );
}

const changedInput = "border-warning bg-white";

function Before({ children }: { children: ReactNode }) {
  return (
    <span className="text-xs font-semibold text-warning">이전 {children}</span>
  );
}

type NumberField = "unit" | "boxes" | "quantity" | "unitPrice";
const numberFields: Record<NumberField, { name: string; minimum: number }> = {
  unit: { name: "단위", minimum: 1 },
  boxes: { name: "상자", minimum: 1 },
  quantity: { name: "수량", minimum: 1 },
  unitPrice: { name: "단가", minimum: 0 },
};

function CorrectionTable({
  salesSlip,
  state,
  original,
  rows,
  canRemove,
  amounts,
  onUpdate,
  onRemove,
}: {
  salesSlip: SalesSlip;
  state: State;
  original: SlipCorrectionRow[];
  rows: SlipCorrectionRow[];
  canRemove: boolean;
  amounts: components["schemas"]["SalesSlipCorrectionItemAmount"][];
  onUpdate: (key: string, values: Partial<SlipCorrectionRow>) => void;
  onRemove: (row: SlipCorrectionRow) => void;
}) {
  const auction = salesSlip.salesType === "AUCTION";
  const fields: NumberField[] = [
    ...(auction || salesSlip.items.some((item) => item.unit != null)
      ? (["unit"] as const)
      : []),
    ...(auction || salesSlip.items.some((item) => item.boxes != null)
      ? (["boxes"] as const)
      : []),
    "quantity",
    ...(auction ? [] : (["unitPrice"] as const)),
  ];
  const head = "px-1.5 py-2 text-left text-xs font-semibold";
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[42rem] text-sm">
        <thead className="border-b border-border bg-muted text-muted-foreground">
          <tr>
            <th className={`${head} pl-3`}>품종</th>
            <th className={`${head} w-24`}>규격</th>
            {fields.map((field) => (
              <th
                key={field}
                className={`${head} ${field === "unitPrice" ? "w-28" : "w-20"}`}
              >
                {numberFields[field].name}
              </th>
            ))}
            {auction ? (
              <>
                <th className={`${head} w-16 text-right`}>연결됨</th>
                <th className={`${head} w-28 pr-3`}>
                  <span className="sr-only">상태와 빼기</span>
                </th>
              </>
            ) : (
              <th className={`${head} w-28 pr-3 text-right`}>금액</th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const before = original.find(({ key }) => key === row.key);
            const lock = state.items?.find(
              ({ itemId }) => itemId === row.itemId,
            );
            const name = itemLabel(before ?? row) || `새 품목 ${index + 1}`;
            const edited =
              before == null || JSON.stringify(before) !== JSON.stringify(row);
            const linked = lock?.linkedQuantity ?? 0;
            const cell = "px-1.5 py-2 align-top";
            const text = (
              field: "spec" | NumberField,
              props: ComponentProps<"input">,
            ) => {
              const changed = before != null && before[field] !== row[field];
              return (
                <>
                  <input
                    className={`${correctionInput} px-2 ${changed ? changedInput : ""} disabled:bg-muted`}
                    value={row[field]}
                    disabled={row.removed}
                    onChange={(event) =>
                      onUpdate(row.key, { [field]: event.target.value })
                    }
                    {...props}
                  />
                  {changed && !row.removed && (
                    <Before>
                      {field === "spec" || !before[field]
                        ? before[field] || "없음"
                        : Number(before[field]).toLocaleString("ko-KR")}
                    </Before>
                  )}
                </>
              );
            };
            return (
              <tr
                key={row.key}
                className={`border-b border-border-subtle last:border-b-0 ${
                  row.removed
                    ? "bg-muted/60"
                    : edited
                      ? "bg-warning-soft/40"
                      : ""
                }`}
              >
                <td className={`${cell} pl-3`}>
                  {row.removed || lock?.varietyLock != null ? (
                    <span
                      className={`flex min-h-10 items-center font-semibold ${row.removed ? "text-muted-foreground line-through" : ""}`}
                    >
                      {row.itemName}
                    </span>
                  ) : (
                    <>
                      <SalesRecordedVarietySelect
                        compactLabel={`${name} 품종`}
                        name={row.itemName}
                        genus={row.genus}
                        varietyId={row.varietyId}
                        disabled={false}
                        onSelect={(variety) =>
                          onUpdate(row.key, {
                            varietyId: String(variety.id),
                            itemName: variety.name,
                            genus: variety.genus,
                          })
                        }
                      />
                      {before && before.varietyId !== row.varietyId && (
                        <Before>{before.itemName}</Before>
                      )}
                    </>
                  )}
                </td>
                <td className={cell}>
                  {text("spec", {
                    "aria-label": `${name} 규격`,
                    maxLength: 100,
                    disabled: row.removed || lock?.specLock != null,
                  })}
                </td>
                {fields.map((field) => {
                  const { name: fieldName, minimum } = numberFields[field];
                  const needed = field === "quantity" || field === "unitPrice";
                  return (
                    <td key={field} className={cell}>
                      {text(field, {
                        "aria-label": `${name} ${fieldName}`,
                        type: "number",
                        // The server says how far a linked quantity can go down.
                        min: minimum,
                        required: needed && !row.removed,
                        disabled:
                          row.removed ||
                          (field === "quantity" && lock?.quantityLock != null),
                      })}
                    </td>
                  );
                })}
                {auction ? (
                  <>
                    <td
                      className={`${cell} text-right leading-10 tabular-nums`}
                    >
                      {linked.toLocaleString("ko-KR")}
                    </td>
                    <td className={`${cell} pr-3`}>
                      <div className="flex min-h-10 items-center justify-end gap-1.5">
                        {row.removed ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={`${name} 되돌리기`}
                            onClick={() =>
                              onUpdate(row.key, { removed: false })
                            }
                          >
                            되돌리기
                          </Button>
                        ) : (
                          <>
                            {before == null && (
                              <StatusBadge tone="orange">새 품목</StatusBadge>
                            )}
                            {linked > 0 ? (
                              <StatusBadge tone="gray">연결 있음</StatusBadge>
                            ) : lock?.removeLock == null ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={`${name} 빼기`}
                                disabled={!canRemove}
                                onClick={() => onRemove(row)}
                              >
                                빼기
                              </Button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </td>
                  </>
                ) : (
                  <td
                    className={`${cell} pr-3 text-right leading-10 tabular-nums`}
                  >
                    <Amount
                      amount={amounts.find(
                        ({ itemId }) => itemId === row.itemId,
                      )}
                      fallback={
                        salesSlip.items.find(({ id }) => id === row.itemId)
                          ?.amount ?? 0
                      }
                    />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** 서버가 계산한 품목 금액의 전후. 고친 값이 없으면 지금 금액. */
function Amount({
  amount,
  fallback,
}: {
  amount: components["schemas"]["SalesSlipCorrectionItemAmount"] | undefined;
  fallback: number;
}) {
  if (!amount || amount.before === amount.after) return count(fallback);
  return (
    <span className="block leading-5">
      <del className="block text-xs text-muted-foreground">
        {count(amount.before)}
      </del>
      <ins className="font-bold text-amber-800 no-underline">
        {count(amount.after)}
      </ins>
    </span>
  );
}

function Effects({
  salesSlip,
  preview,
}: {
  salesSlip: SalesSlip;
  preview: SlipCorrectionPreview;
}) {
  const effect = preview.effect;
  if (!effect || !preview.changes?.length)
    return <Unchanged name="고친 값" value="없음" />;
  const auction = salesSlip.salesType === "AUCTION";
  const receivable = effect.receivableChange ?? 0;
  return (
    <>
      {effect.quantityBefore !== effect.quantityAfter && (
        <Change
          name={auction ? "출하 수량 합계" : "판매 수량 합계"}
          before={count(effect.quantityBefore)}
          after={`${count(effect.quantityAfter)}분`}
        />
      )}
      {effect.waiting?.map((item) => (
        <Change
          key={item.itemId}
          name={`${itemLabel(item)} 대기`}
          before={count(item.before)}
          after={`${count(item.after)}분`}
        />
      ))}
      {effect.totalAmountBefore === effect.totalAmountAfter ? (
        <Unchanged
          name="전표 금액"
          value={`${count(effect.totalAmountAfter)}원 그대로${auction ? " (낙찰 결과로 정해짐)" : ""}`}
        />
      ) : (
        <Change
          name="전표 금액"
          before={count(effect.totalAmountBefore)}
          after={`${count(effect.totalAmountAfter)}원`}
        />
      )}
      {receivable !== 0 && (
        <Unchanged
          name={`${salesSlip.partner.name} 미수 잔액`}
          value={`${count(Math.abs(receivable))}원 ${receivable > 0 ? "늘어남" : "줄어듦"}`}
          strong
        />
      )}
      {effect.expectedPaymentDateBefore !== effect.expectedPaymentDateAfter && (
        <Change
          name="입금 예정일"
          before={formatShortDate(effect.expectedPaymentDateBefore)}
          after={formatShortDate(effect.expectedPaymentDateAfter)}
        />
      )}
    </>
  );
}

function Unchanged({
  name,
  value,
  strong = false,
}: {
  name: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0 text-foreground-subtle">{name}</dt>
      <dd
        className={`shrink-0 tabular-nums ${strong ? "font-bold text-amber-800" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}

function count(value: number | null | undefined) {
  return (value ?? 0).toLocaleString("ko-KR");
}
