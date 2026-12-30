import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  needsExplicitConfirm,
  salesReviewGroups,
  sharedQuantityOf,
} from "../../lib/salesPhotoReviews";
import {
  waitingRereadFields,
  type RereadFormField,
  type RereadItemField,
} from "../../lib/salesPhotoReread";
import type {
  SalesItemForm,
  SalesNameCandidate,
  SalesReviewCause,
  SalesReviewField,
  SalesSlipForm,
} from "../../model/types";

export type SalesReviewActions = {
  confirm: (field: SalesReviewField, indices?: number[]) => void;
  resolveReread: (
    choice:
      | { index: number; field: RereadItemField }
      | { index: null; field: RereadFormField },
    useRead: boolean,
  ) => void;
  confirmSharedQuantity: (id: number) => void;
  releaseSharedQuantity: (id: number) => void;
};

const causeLabels: Partial<Record<SalesReviewCause, string>> = {
  UNUSUAL: "평소와 다름",
  MISMATCH: "계산이 맞지 않음",
  INCLUSION: "품목 포함 여부",
  OVERWRITTEN: "고쳐 쓴 값",
};
const fieldLabels: Partial<Record<SalesReviewField, string>> = {
  SALE_DATE: "판매일·출하일",
  PARTNER: "거래처",
  SALES_TYPE: "판매 유형",
  SLIP_MEMO: "메모",
  ITEM_NAME: "품종",
  GENUS: "속",
  GRADE: "등급",
  UNIT: "단위",
  BOXES: "상자 수",
  QUANTITY: "수량",
  UNIT_PRICE: "단가",
  AMOUNT: "금액",
  ITEM_MEMO: "품목 메모",
};
const rereadItemLabels: Record<RereadItemField, string> = {
  itemName: "품종",
  spec: "등급",
  unit: "단위",
  boxes: "상자 수",
  quantity: "수량",
  unitPrice: "단가",
  memo: "품목 메모",
};
const rereadFormLabels: Record<RereadFormField, string> = {
  salesType: "판매 유형",
  saleDate: "판매일·출하일",
  partnerId: "거래처",
  memo: "메모",
  items: "품목 전체",
};

const buttonClass =
  "h-8 shrink-0 rounded-md border border-amber-400 bg-white px-2.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 max-lg:h-11 max-lg:px-3 max-lg:text-sm";

function Note({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2">
      <p className="min-w-0 flex-1 basis-56 text-sm break-words text-amber-950">
        <span className="font-semibold">{title}</span>
        <span className="ml-1.5">{children}</span>
      </p>
      <span className="flex flex-wrap gap-2">{actions}</span>
    </li>
  );
}

function Notes({ label, children }: { label: string; children: ReactNode[] }) {
  return children.length ? (
    <ul
      aria-label={label}
      className="divide-y divide-amber-200 rounded-md border border-amber-300 bg-amber-50"
    >
      {children}
    </ul>
  ) : null;
}

function rereadNote(
  key: string,
  label: string,
  value: ReactNode,
  disabled: boolean,
  resolve: (useRead: boolean) => void,
) {
  return (
    <Note
      key={`reread-${key}`}
      title={`${label} 다시 읽은 값`}
      actions={
        <>
          <button
            type="button"
            className={buttonClass}
            disabled={disabled}
            onClick={() => resolve(false)}
          >
            입력한 값 유지
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={disabled}
            onClick={() => resolve(true)}
          >
            다시 읽은 값 사용
          </button>
        </>
      }
    >
      {value || "빈칸"}
    </Note>
  );
}

/** Things about one row that have to be settled on purpose, one note for each cause. */
export function SalesItemReviewNotes({
  form,
  item,
  index,
  disabled,
  actions,
}: {
  form: SalesSlipForm;
  item: SalesItemForm;
  index: number;
  disabled: boolean;
  actions: SalesReviewActions;
}) {
  const shared = sharedQuantityOf(form, item);
  const groups = salesReviewGroups(item.fieldReviews).filter((group) =>
    needsExplicitConfirm(group.cause),
  );
  const notes = groups.flatMap((group) => {
    // The total and how it was divided are shown together below.
    if (group.cause === "SHARED" && shared) return [];
    const names = group.fields.flatMap((field) => fieldLabels[field] ?? []);
    return [
      <Note
        key={`${group.cause}-${group.fields[0]}`}
        title={[causeLabels[group.cause] ?? "함께 적힌 값", names.join("·")]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <button
            type="button"
            className={buttonClass}
            disabled={disabled}
            onClick={() =>
              group.fields.forEach((field) => actions.confirm(field, [index]))
            }
          >
            확인 완료
          </button>
        }
      >
        {group.reasons.join(" · ")}
      </Note>,
    ];
  });
  const sharedReview = groups.find((group) => group.cause === "SHARED");
  if (shared && (sharedReview || shared.entered !== shared.quantity)) {
    const matched = shared.entered === shared.quantity;
    notes.push(
      <Note
        key="shared"
        title={`함께 적힌 총수량 ${shared.quantity.toLocaleString()}개 · 나눈 수량 합 ${shared.entered.toLocaleString()}개`}
        actions={
          <>
            <button
              type="button"
              className={buttonClass}
              disabled={disabled}
              onClick={() => actions.releaseSharedQuantity(shared.id)}
            >
              묶음 해제
            </button>
            <button
              type="button"
              className={buttonClass}
              disabled={disabled || !matched}
              onClick={() => actions.confirmSharedQuantity(shared.id)}
            >
              배분 확인
            </button>
          </>
        }
      >
        {matched
          ? (sharedReview?.reasons.join(" · ") ?? "")
          : "합이 총수량과 같아야 확인할 수 있습니다."}
      </Note>,
    );
  }
  for (const field of waitingRereadFields(item))
    notes.push(
      rereadNote(
        field,
        rereadItemLabels[field],
        item.reread?.[field],
        disabled,
        (useRead) => actions.resolveReread({ index, field }, useRead),
      ),
    );
  return <Notes label={`${index + 1}번째 품목 확인 사항`}>{notes}</Notes>;
}

export function SalesFormReviewNotes({
  form,
  disabled,
  actions,
}: {
  form: SalesSlipForm;
  disabled: boolean;
  actions: SalesReviewActions;
}) {
  const notes = salesReviewGroups(form.fieldReviews)
    .filter((group) => needsExplicitConfirm(group.cause))
    .map((group) => (
      <Note
        key={group.fields[0]}
        title={`${causeLabels[group.cause] ?? "확인"} · ${group.fields.map((field) => fieldLabels[field]).join("·")}`}
        actions={
          <button
            type="button"
            className={buttonClass}
            disabled={disabled}
            onClick={() =>
              group.fields.forEach((field) => actions.confirm(field))
            }
          >
            확인 완료
          </button>
        }
      >
        {group.reasons.join(" · ")}
      </Note>
    ));
  const read = form.reread;
  const values: Partial<Record<RereadFormField, ReactNode>> = {
    ...(read && "salesType" in read
      ? { salesType: read.salesType === "AUCTION" ? "경매 출하" : "직접 판매" }
      : {}),
    ...(read && "saleDate" in read ? { saleDate: read.saleDate } : {}),
    ...(read && "partnerId" in read
      ? { partnerId: "입력한 거래처와 다릅니다." }
      : {}),
    ...(read && "memo" in read ? { memo: read.memo } : {}),
    ...(read && "items" in read
      ? {
          items: (read.items ?? [])
            .map((item) => `${item.itemName || "품종 미확인"} ${item.quantity}`)
            .join(", "),
        }
      : {}),
  };
  for (const [name, value] of Object.entries(values)) {
    const field = name as RereadFormField;
    notes.push(
      rereadNote(field, rereadFormLabels[field], value, disabled, (useRead) =>
        actions.resolveReread({ index: null, field }, useRead),
      ),
    );
  }
  return <Notes label="전표 기본 정보 확인 사항">{notes}</Notes>;
}

/** Registered names close to the written one. Nothing is chosen until the person presses one. */
export function SalesNameCandidates({
  candidates,
  label,
  disabled,
  className,
  onSelect,
}: {
  candidates?: SalesNameCandidate[];
  label: string;
  disabled: boolean;
  className?: string;
  onSelect: (candidate: SalesNameCandidate) => void;
}) {
  if (!candidates?.length) return null;
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      <span className="text-xs text-[#526158]">비슷한 등록 이름</span>
      {candidates.map((candidate) => (
        <button
          key={candidate.id}
          type="button"
          disabled={disabled}
          className="h-7 rounded-md border border-input bg-white px-2.5 text-xs font-semibold text-[#29422e] hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 max-lg:h-11 max-lg:px-3 max-lg:text-sm"
          onClick={() => onSelect(candidate)}
        >
          {candidate.name}
          {candidate.genus ? ` / ${candidate.genus}` : ""}
        </button>
      ))}
    </div>
  );
}
