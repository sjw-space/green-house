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
import { cn } from "@/shared/lib/cn";
import {
  DialogFrame,
  DialogNotice,
  DialogSection,
  DialogTable,
  FactItem,
  RowNo,
  RowNoHead,
} from "@/shared/ui/DialogFrame";
import {
  CardCell,
  CardFields,
  CardHint,
  CardRow,
  changedCellClassName,
  tableControlClassName,
} from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { Lock, Trash2 } from "lucide-react";
import { InfoPopover } from "@/shared/ui/InfoPopover";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import {
  emptySlipCorrectionRow,
  isMemoChange,
  isStaleSlip,
  itemLabel,
  keptRows,
  onlyInternalMemoChanged,
  saleDateLabel,
  slipChangeLine,
  slipBlockerCards,
  slipCorrectionDraft,
  slipCorrectionInput,
  slipIssueMessage,
  slipLockNotes,
  STALE_SLIP_CARD,
  type SlipCorrectionInput,
  type SlipCorrectionRow,
} from "../../lib/slipCorrection";
import type { BlockerCard } from "../../lib/collectedConnection";
import {
  BlockerCards,
  Change,
  ChangesSection,
  ReasonField,
} from "../common/CorrectionDialogParts";
import { slipVarietyTexts } from "@/entities/farm/slipVariety";
import { SalesRecordedVarietySelect } from "./SalesRecordedVarietySelect";
import { useSalesSlipPhoto } from "./SalesSlipPhotoPreview";
import { SalesSlipPhotoViewer } from "./SalesSlipPhotoViewer";
import {
  correctSalesSlip,
  slipCorrectionPreviewOptions,
  slipCorrectionStateOptions,
  updateSlipInternalMemo,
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

/** 완료한 전표의 정정. 값이 막힌 전표는 이유를 보여주고 메모만 고친다. */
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
  const stale = cards[0] === STALE_SLIP_CARD;
  if (!state.data || stale || !state.data.memoCorrectable)
    return (
      <DialogFrame
        context={slipName(opened)}
        title={cards.length ? "지금은 고칠 수 없습니다" : "전표 정정"}
        error={cards.length ? undefined : state.error?.message}
        onClose={props.onClose}
        returnFocus={props.onRestoreFocus}
      >
        {cards.length ? (
          <BlockerCards cards={cards} onRefresh={props.onRefresh} />
        ) : state.error ? null : (
          <p
            role="status"
            className="py-6 text-center text-sm text-muted-foreground"
          >
            고칠 수 있는 내용을 확인하고 있습니다.
          </p>
        )}
      </DialogFrame>
    );
  return (
    <CorrectionForm
      salesSlip={opened}
      state={state.data}
      blockers={cards}
      onRejected={() => void state.refetch()}
      {...props}
    />
  );
}

function slipName(slip: SalesSlip) {
  return `전표 #${slip.id} · ${slip.salesType === "AUCTION" ? "경매" : "일반 판매"} · ${slip.partner.name}`;
}

function CorrectionForm({
  salesSlip,
  state,
  blockers,
  onSaved,
  onRejected,
  onRefresh,
  onClose,
  onRestoreFocus,
}: Props & {
  state: State;
  /** Why the date and the items cannot be corrected. The memos still can. */
  blockers: BlockerCard[];
  onRejected: () => void;
}) {
  const formId = useId();
  const addedRows = useRef(0);
  const auction = salesSlip.salesType === "AUCTION";
  const [original] = useState(() => slipCorrectionDraft(salesSlip));
  const [draft, setDraft] = useState(original);
  const [reason, setReason] = useState("");
  const input = slipCorrectionInput(draft, salesSlip);
  const changed = JSON.stringify(draft) !== JSON.stringify(original);
  const onlyInternalMemo = onlyInternalMemoChanged(draft, original);
  const corrected = changed && !onlyInternalMemo;
  const memosOnly = blockers.length > 0;
  const preview = useQuery({
    ...slipCorrectionPreviewOptions(
      salesSlip.id,
      corrected ? input : undefined,
    ),
    placeholderData: keepPreviousData,
  });
  const save = useMutation({
    mutationFn: (correction: SlipCorrectionInput) =>
      onlyInternalMemo
        ? updateSlipInternalMemo(salesSlip.id, correction.internalMemo ?? null)
        : correctSalesSlip(salesSlip.id, { correction, reason: reason.trim() }),
    onSuccess: onSaved,
    onError: () => {
      onRejected();
      if (corrected) void preview.refetch();
    },
  });
  const { info, hasPhoto, photo } = useSalesSlipPhoto(salesSlip.id, true);

  const answered = corrected && input != null ? preview.data : undefined;
  const cards = [save.error, preview.error].some(isStaleSlip)
    ? [STALE_SLIP_CARD]
    : slipBlockerCards(answered?.blockers);
  if (cards.length)
    return (
      <DialogFrame
        context={slipName(salesSlip)}
        title="지금은 고칠 수 없습니다"
        onClose={onClose}
        returnFocus={onRestoreFocus}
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

  const savable = onlyInternalMemo || (checked && reason.trim() !== "");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (input && savable) save.mutate(input);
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

  const dateLabel = saleDateLabel(salesSlip.salesType);
  const dateLocked = memosOnly || state.dateLock != null;
  const dateChanged = draft.saleDate !== original.saleDate;
  const showPhoto = hasPhoto || info.isPending;
  return (
    <DialogFrame
      context={slipName(salesSlip)}
      title="전표 정정"
      form
      error={
        input && issues.length > 0
          ? issues.map((issue, index) => (
              <span key={index} className="block">
                {slipIssueMessage(issue, draft)}
              </span>
            ))
          : (save.error?.message ??
            (corrected && input ? preview.error?.message : undefined))
      }
      closeLabel="돌아가기"
      width={showPhoto ? "max-w-7xl" : "max-w-4xl"}
      phoneBack="전표 상세"
      note={
        auction && !memosOnly ? "연결된 수량보다 적게는 못 줄입니다" : undefined
      }
      saving={save.isPending}
      onClose={onClose}
      returnFocus={onRestoreFocus}
      actions={
        <Button
          type="submit"
          form={formId}
          disabled={!savable || !input || save.isPending}
        >
          정정 저장
        </Button>
      }
    >
      <div
        className={
          showPhoto
            ? "grid gap-4 max-lg:gap-3 lg:grid-cols-[minmax(0,16.5rem)_minmax(0,1fr)]"
            : undefined
        }
      >
        {showPhoto && (
          <div className="rounded-sm border border-border bg-panel p-1.5 lg:sticky lg:top-0 lg:self-start">
            {photo.data ? (
              <SalesSlipPhotoViewer
                src={`data:${photo.data.contentType};base64,${photo.data.contentBase64}`}
                alt="전표에 첨부된 사진"
                title={`전표 #${salesSlip.id} 사진`}
                className="h-auto max-h-[60dvh] w-full object-contain max-lg:max-h-60"
              />
            ) : (
              <p
                role="status"
                className="py-10 text-center text-sm text-muted-foreground"
              >
                {photo.isError
                  ? "사진을 불러오지 못했습니다."
                  : "사진을 불러오는 중입니다."}
              </p>
            )}
          </div>
        )}
        <form id={formId} className="min-w-0" onSubmit={submit}>
          {memosOnly && (
            <section aria-label="고칠 수 없는 값">
              <DialogNotice tone="warning">
                <h3 className="font-semibold">
                  지금은 메모만 고칠 수 있습니다
                </h3>
                <ul className="mt-0.5">
                  {blockers.map(({ key, label, text }) => (
                    <li key={key}>
                      <strong className="font-semibold">{label}</strong> ·{" "}
                      {text}
                    </li>
                  ))}
                </ul>
              </DialogNotice>
            </section>
          )}
          {!auction && !memosOnly && (
            <DialogNotice>
              입력을 잘못한 것을 고칠 때 씁니다. 실제로 값을 깎았거나
              돌려받았다면 가격 조정이나 반품을 쓰세요.
            </DialogNotice>
          )}
          {dateLocked && (
            <p className="flex items-center gap-3 text-sm">
              <span className="text-meta text-muted-foreground">
                {dateLabel}
              </span>
              <LockedValue>{formatShortDate(original.saleDate)}</LockedValue>
            </p>
          )}
          <CardFields className="[--card-label:92px]">
            <CardRow columns={2}>
              {!dateLocked && (
                <FormField
                  className={dateChanged ? changedCellClassName : undefined}
                  label={dateLabel}
                  required
                  hint={
                    dateChanged && (
                      <Before>{formatShortDate(original.saleDate)}</Before>
                    )
                  }
                >
                  <Input
                    type="date"
                    required
                    value={draft.saleDate}
                    onChange={(event) =>
                      setDraft({ ...draft, saleDate: event.target.value })
                    }
                  />
                </FormField>
              )}
              <MemoInput
                label="메모"
                info="인쇄물에 함께 나옵니다."
                before={original.memo}
                value={draft.memo}
                onChange={(memo) => setDraft({ ...draft, memo })}
              />
              <MemoInput
                label="내부 메모"
                info="인쇄되지 않습니다. 정정 이력에도 남지 않고, 이것만 고칠 때는 사유가 필요 없습니다."
                before={original.internalMemo}
                value={draft.internalMemo}
                onChange={(internalMemo) =>
                  setDraft({ ...draft, internalMemo })
                }
              />
            </CardRow>
          </CardFields>
          <DialogSection
            title={
              <>
                품목{" "}
                <span className="font-normal">{keptRows(draft).length}건</span>
              </>
            }
            action={
              auction && !memosOnly && state.addLock == null ? (
                <Button variant="outline" onClick={addRow}>
                  품목 추가
                </Button>
              ) : undefined
            }
          >
            <CorrectionTable
              salesSlip={salesSlip}
              state={state}
              original={original.rows}
              rows={draft.rows}
              valuesLocked={memosOnly}
              canRemove={keptRows(draft).length > 1}
              amounts={answered?.effect?.amounts ?? []}
              onUpdate={updateRow}
              onRemove={removeRow}
            />
            {slipLockNotes(state).map((note) => (
              <DialogNotice key={note}>{note}</DialogNotice>
            ))}
          </DialogSection>
          <div>
            <CardFields className="[--card-label:92px]">
              <CardRow>
                <ReasonField
                  label="정정 사유"
                  required={!onlyInternalMemo}
                  value={reason}
                  onChange={setReason}
                />
              </CardRow>
            </CardFields>
            <CardHint>정정 이력에 남습니다. 인쇄되지 않습니다.</CardHint>
          </div>
          {!corrected ? null : input == null ? (
            <DialogNotice>
              {auction ? "품종과 수량을" : "수량과 단가를"} 모두 바르게 입력하면
              바뀌는 내용을 볼 수 있습니다.
            </DialogNotice>
          ) : issues.length > 0 || preview.error ? null : (
            <ChangesSection
              title="저장하면 이렇게 바뀝니다"
              loading={preview.isPending || preview.isPlaceholderData}
            >
              {answered && <Effects salesSlip={salesSlip} preview={answered} />}
            </ChangesSection>
          )}
        </form>
      </div>
    </DialogFrame>
  );
}

function Before({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "block text-meta font-normal break-words text-muted-foreground",
        className,
      )}
    >
      이전 {children}
    </span>
  );
}

/** A value that cannot be changed here. */
function LockedValue({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5">
      <span className="min-w-0 break-words">{children}</span>
      <Lock
        className="size-3 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="sr-only">고칠 수 없음</span>
    </span>
  );
}

function MemoInput({
  label,
  info,
  before,
  value,
  onChange,
}: {
  label: string;
  info: string;
  before: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const changed = before !== value;
  return (
    <CardCell
      className={changed ? changedCellClassName : undefined}
      label={
        <>
          <label htmlFor={id}>{label}</label>
          <InfoPopover label={label}>{info}</InfoPopover>
        </>
      }
      hint={changed && <Before>{before || "없음"}</Before>}
    >
      <Input
        id={id}
        maxLength={1000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </CardCell>
  );
}

type NumberField = "unit" | "boxes" | "quantity" | "unitPrice";
const numberFields: Record<
  NumberField,
  { name: string; minimum: number; width: string }
> = {
  unit: { name: "단위", minimum: 1, width: "w-24" },
  boxes: { name: "상자", minimum: 1, width: "w-27" },
  quantity: { name: "수량", minimum: 1, width: "w-30" },
  unitPrice: { name: "단가", minimum: 0, width: "w-40" },
};

function CorrectionTable({
  salesSlip,
  state,
  original,
  rows,
  valuesLocked,
  canRemove,
  amounts,
  onUpdate,
  onRemove,
}: {
  salesSlip: SalesSlip;
  state: State;
  original: SlipCorrectionRow[];
  rows: SlipCorrectionRow[];
  /** Only the memos can be corrected. */
  valuesLocked: boolean;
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
  return (
    <DialogTable className="min-w-[53rem]">
      <thead>
        <tr>
          <RowNoHead />
          <th>품종</th>
          <th className="w-24">규격</th>
          {fields.map((field) => (
            <th
              key={field}
              className={cn("text-right", numberFields[field].width)}
            >
              {numberFields[field].name}
            </th>
          ))}
          <th className="w-36">메모</th>
          {auction ? (
            <>
              <th className="w-22 text-right">경매 연결</th>
              <th className="w-28">
                <span className="sr-only">상태와 빼기</span>
              </th>
            </>
          ) : (
            <th className="w-28 text-right">금액</th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const before = original.find(({ key }) => key === row.key);
          const lock = state.items?.find(({ itemId }) => itemId === row.itemId);
          const name = itemLabel(before ?? row) || `새 품목 ${index + 1}`;
          const linked = lock?.linkedQuantity ?? 0;
          const text = (
            field: "spec" | "memo" | NumberField,
            props: ComponentProps<"input">,
          ) => {
            const changed =
              before != null && !row.removed && before[field] !== row[field];
            const number = props.type === "number";
            if (row.removed || props.disabled) {
              const value =
                number && row[field]
                  ? Number(row[field]).toLocaleString("ko-KR")
                  : row[field];
              return (
                <span className={cn("block px-2", number && "text-right")}>
                  {row.removed ? (
                    <del className="text-muted-foreground">{value}</del>
                  ) : value ? (
                    <LockedValue>{value}</LockedValue>
                  ) : null}
                </span>
              );
            }
            return (
              <span className="relative block">
                {changed && number && (
                  <Before className="pointer-events-none absolute inset-y-0 left-2 flex items-center">
                    {before[field]
                      ? Number(before[field]).toLocaleString("ko-KR")
                      : "없음"}
                  </Before>
                )}
                <Input
                  value={row[field]}
                  className={changed ? "font-semibold" : undefined}
                  onChange={(event) =>
                    onUpdate(row.key, { [field]: event.target.value })
                  }
                  {...props}
                />
                {changed && !number && (
                  <Before className="px-2 pt-0.5">
                    {before[field] || "없음"}
                  </Before>
                )}
              </span>
            );
          };
          return (
            <tr key={row.key} className={row.removed ? "bg-panel" : undefined}>
              <RowNo index={index} />
              <td className={tableControlClassName}>
                {row.removed || valuesLocked || lock?.varietyLock != null ? (
                  <span
                    className={cn(
                      "block px-2 font-semibold",
                      row.removed &&
                        "font-normal text-muted-foreground line-through",
                    )}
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
                      <Before className="px-2 pt-0.5">{before.itemName}</Before>
                    )}
                  </>
                )}
              </td>
              <td className={tableControlClassName}>
                {text("spec", {
                  "aria-label": `${name} 규격`,
                  maxLength: 100,
                  disabled:
                    row.removed || valuesLocked || lock?.specLock != null,
                })}
              </td>
              {fields.map((field) => {
                const { name: fieldName, minimum } = numberFields[field];
                const needed = field === "quantity" || field === "unitPrice";
                return (
                  <td key={field} className={tableControlClassName}>
                    {text(field, {
                      "aria-label": `${name} ${fieldName}`,
                      type: "number",
                      // The server says how far a linked quantity can go down.
                      min: minimum,
                      required: needed && !row.removed,
                      disabled:
                        row.removed ||
                        valuesLocked ||
                        (field === "quantity" && lock?.quantityLock != null),
                    })}
                  </td>
                );
              })}
              <td className={tableControlClassName}>
                {text("memo", {
                  "aria-label": `${name} 메모`,
                  maxLength: 1000,
                  placeholder: slipVarietyTexts(row.itemName, row.genus)
                    ?.memoExample,
                })}
              </td>
              {auction ? (
                <>
                  <td className="text-right">
                    {linked > 0 ? (
                      `${linked.toLocaleString("ko-KR")}분`
                    ) : (
                      <span className="text-muted-foreground">없음</span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1.5">
                      {row.removed ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={`${name} 되돌리기`}
                          onClick={() => onUpdate(row.key, { removed: false })}
                        >
                          되돌리기
                        </Button>
                      ) : (
                        <>
                          {before == null && (
                            <StatusBadge tone="orange">새 품목</StatusBadge>
                          )}
                          {linked === 0 &&
                          !valuesLocked &&
                          lock?.removeLock == null ? (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`${name} 빼기`}
                              title="빼기"
                              disabled={!canRemove}
                              onClick={() => onRemove(row)}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </td>
                </>
              ) : (
                <td className="text-right">
                  <Amount
                    amount={amounts.find(({ itemId }) => itemId === row.itemId)}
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
    </DialogTable>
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
      <del className="block text-meta text-muted-foreground">
        {count(amount.before)}
      </del>
      <ins className="font-semibold no-underline">{count(amount.after)}</ins>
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
  if (!preview.changes?.length)
    return <Unchanged name="고친 값" value="없음" />;
  const memos = preview.changes.filter(isMemoChange).map((change) => {
    const { name, before, after } = slipChangeLine(change, salesSlip.salesType);
    return (
      <Change
        key={`${change.itemId}-${name}`}
        name={name}
        before={before}
        after={after}
        text
      />
    );
  });
  // Only memos changed, so no quantity or amount does.
  const effect = preview.effect;
  if (!effect) return memos;
  const auction = salesSlip.salesType === "AUCTION";
  const receivable = effect.receivableChange ?? 0;
  return (
    <>
      {memos}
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
    <FactItem label={name} tone={strong ? "warning" : "default"}>
      {value}
    </FactItem>
  );
}

function count(value: number | null | undefined) {
  return (value ?? 0).toLocaleString("ko-KR");
}
