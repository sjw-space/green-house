import {
  useId,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from "react";
import { ChevronRight, Plus } from "lucide-react";
import type { SalesOrchidGroupOption } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import {
  CardCell,
  CardFields,
  CardRow,
  SegmentedRadio,
} from "@/shared/ui/CardFields";
import { Button, buttonVariants } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { salesDispatchLabel } from "../../lib/salesDisplay";
import {
  hasNoSalesItems,
  salesItemProblem,
  salesSlipMissing,
} from "../../lib/salesForm";
import {
  salesItemGroups,
  salesReviewEntries,
  salesReviewItems,
  salesReviewLine,
} from "../../lib/salesPhotoReviews";
import type {
  SalesAllocationForm,
  SalesItemForm,
  SalesReviewField,
  SalesSlipForm,
  SalesSlipFormMode,
} from "../../model/types";
import { BusinessPartnerSelect } from "../common/BusinessPartnerSelect";
import { SelectField, TextField } from "../common/FormFields";
import {
  ActiveReviewContext,
  ReviewReason,
  useReviewCell,
} from "../common/InputReview";
import { PhoneReviewLines } from "../mobile/PhoneReviewLines";
import { PhoneSlipItemRow } from "../mobile/PhoneSlipItemRow";
import { PhoneSlipItemSheet } from "../mobile/PhoneSlipItemSheet";
import { SalesOrchidGroupSearchSelect } from "./SalesOrchidGroupSearchSelect";
import type { SalesReviewActions } from "./SalesSlipReviewList";
import { slipReview } from "./slipInputReviews";

/**
 * The slip form on phones, and inside their photo window (`embedded`): the facts in one box, then a
 * line for each item, whose fields open in a sheet. Wide screens have `SalesSlipWindow`.
 */
export function SalesSlipCreateForm({
  embedded = false,
  before,
  after,
  photo,
  reviewActions,
  readOnly = false,
  submitLabel,
  pendingLabel = "저장 중",
  onConnectGroups,
  errorMessage,
  form,
  mode,
  saving,
  totalAmount,
  onAddItem,
  onSelectGroups,
  onRemoveGroup,
  onAutomaticAllocation,
  onResetAllocation,
  selectedGroups,
  allocationIssue,
  onAllocationChange,
  onCancel,
  onChange,
  onRemoveItem,
  onSubmit,
  onSalesTypeChange,
  onRecordingModeChange,
  onUpdateItem,
  onConfirmReview,
}: {
  /** Part of the photo window instead of a window of its own. */
  embedded?: boolean;
  /** Above the fields, scrolling with them. */
  before?: ReactNode;
  /** Below the items. */
  after?: ReactNode;
  /** The paper it was read from, for the sheet of an item. */
  photo?: ReactNode;
  /** Settles what has to be looked at. */
  reviewActions?: SalesReviewActions;
  readOnly?: boolean;
  submitLabel?: string;
  pendingLabel?: string;
  onConnectGroups?: (
    indices: number[],
    groups: SalesOrchidGroupOption[],
  ) => void;
  errorMessage: string | null;
  form: SalesSlipForm;
  mode: SalesSlipFormMode;
  saving: boolean;
  totalAmount: number;
  onAddItem: (index: number) => void;
  onSelectGroups: (groups: SalesOrchidGroupOption[]) => void;
  onRemoveGroup: (id: string) => void;
  onAutomaticAllocation: (index: number) => void;
  onResetAllocation: (index: number) => void;
  selectedGroups: SalesAllocationForm[];
  allocationIssue: string | null;
  onAllocationChange: (
    index: number,
    allocationIndex: number,
    field: keyof SalesAllocationForm,
    value: string,
  ) => void;
  onCancel: () => void;
  onChange: <K extends keyof SalesSlipForm>(
    field: K,
    value: SalesSlipForm[K],
  ) => void;
  onRemoveItem: (index: number) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  onSalesTypeChange: (salesType: SalesSlipForm["salesType"]) => void;
  onRecordingModeChange: (recordOnly: boolean) => void;
  onUpdateItem: (
    index: number,
    field: keyof SalesItemForm,
    value: string,
  ) => void;
  onConfirmReview?: (field: SalesReviewField, indices?: number[]) => void;
}) {
  const id = useId();
  const factsRef = useRef<HTMLDivElement>(null);
  const [openItem, setOpenItem] = useState<number | null>(null);
  const [reviewed, setReviewed] = useState<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(
    typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const auction = form.salesType === "AUCTION";
  const editing = mode === "edit";
  const disabled = saving || readOnly;
  const noItems = hasNoSalesItems(form);
  const groups = salesItemGroups(form);
  /** In the order of the list: lines of one variety together. */
  const order = groups.flatMap((group) => group.rows.map((row) => row.index));
  const totalQuantity = form.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0,
  );

  const reviewFor = (field: SalesReviewField) =>
    slipReview(form, field, onConfirmReview);
  const typeReview = reviewFor("SALES_TYPE");
  const typeCell = useReviewCell(typeReview);
  const entries = reviewActions ? salesReviewEntries(form) : [];
  const active = entries.find((entry) => entry.key === reviewed);
  const reviewsOf = (index: number) =>
    entries.filter((entry) => salesReviewItems(form, entry).includes(index));

  const missing = salesSlipMissing(form, true);
  const problem = form.items
    .map((item) => salesItemProblem(form, item))
    .find(Boolean);
  const blocked =
    missing != null || Boolean(problem) || allocationIssue != null;

  function openNextReview() {
    const at = entries.findIndex((entry) => entry.key === reviewed);
    const next = entries[(at + 1) % entries.length];
    const [index] = salesReviewItems(form, next);
    setReviewed(next.key);
    if (index === undefined)
      factsRef.current?.scrollIntoView({ block: "start" });
    else setOpenItem(index);
  }

  const openGroup =
    openItem != null &&
    groups.find((group) => group.rows.some((row) => row.index === openItem));
  const openAt = openItem == null ? -1 : order.indexOf(openItem);

  const groupSelect = (
    <SalesOrchidGroupSearchSelect
      buttonClassName={cn(
        buttonVariants({ variant: "outline" }),
        "h-9 px-3 [&>svg]:hidden",
      )}
      disabled={disabled}
      selectedIds={selectedGroups.map((group) => group.orchidGroupId)}
      onSelect={onSelectGroups}
    />
  );

  const content = (
    <ActiveReviewContext value={active?.target ?? null}>
      {!embedded ? (
        <DialogTitle className="sr-only">
          {editing ? "전표 수정" : "전표 작성"}
        </DialogTitle>
      ) : null}
      <form
        className="flex min-h-0 flex-1 flex-col"
        aria-busy={saving}
        onSubmit={(event) => {
          if (saving || blocked) event.preventDefault();
          else onSubmit(event);
        }}
      >
        {entries.length ? (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-warning-soft px-3 py-1.5">
            <p className="text-base font-semibold text-warning">
              확인할 것 {entries.length}개
            </p>
            <Button
              variant="outline"
              className="h-9 gap-1 px-3"
              onClick={openNextReview}
            >
              다음 확인
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ) : null}
        {/* relative: text for screen readers only stays inside this part. */}
        <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {before}
          <div
            ref={factsRef}
            className="border-b border-border-strong px-3 pt-3 pb-2"
          >
            <fieldset disabled={disabled} className="min-w-0">
              <legend className="sr-only">전표 기본 정보</legend>
              <CardFields className={cn(readOnly && "bg-panel")}>
                <CardRow>
                  {editing ? null : (
                    <CardCell
                      {...typeCell}
                      label="판매 유형"
                      // The choice shows the focus itself.
                      className={cn("shadow-none!", typeCell.className)}
                    >
                      <SegmentedRadio
                        label="판매 유형"
                        describedBy={typeReview && `${id}-type`}
                        value={form.salesType}
                        options={[
                          {
                            value: "DIRECT",
                            label: <TypeLabel>일반</TypeLabel>,
                          },
                          {
                            value: "AUCTION",
                            label: <TypeLabel>경매</TypeLabel>,
                          },
                        ]}
                        onChange={(type) => {
                          onSalesTypeChange(type);
                          onConfirmReview?.("SALES_TYPE");
                        }}
                      />
                      <ReviewReason id={`${id}-type`} review={typeReview} />
                    </CardCell>
                  )}
                  {editing ? null : (
                    <CardCell label="등록 방법" className="shadow-none!">
                      <SegmentedRadio
                        label="등록 방법"
                        value={form.recordOnly ? "RECORD" : "GROUP"}
                        options={[
                          { value: "GROUP", label: "난 묶음 연결" },
                          {
                            value: "RECORD",
                            label: (
                              <>
                                기록만<span className="sr-only"> 등록</span>
                              </>
                            ),
                          },
                        ]}
                        onChange={(value) =>
                          onRecordingModeChange(value === "RECORD")
                        }
                      />
                    </CardCell>
                  )}
                  <TextField
                    label={auction ? "출하일" : "판매일"}
                    required
                    type="date"
                    review={reviewFor("SALE_DATE")}
                    disabled={disabled}
                    value={form.saleDate}
                    onChange={(value) => onChange("saleDate", value)}
                  />
                  <BusinessPartnerSelect
                    key={form.salesType}
                    layout="cell"
                    label={auction ? "경매장" : "거래처"}
                    value={form.partnerId}
                    onChange={(value) => onChange("partnerId", value)}
                    auctionHouse={auction}
                    activeOnly
                    creatable
                    writtenName={form.writtenPartnerName}
                    suggestions={form.partnerCandidates}
                    review={reviewFor("PARTNER")}
                    required
                    disabled={disabled}
                  />
                  <SelectField
                    label="출고·출하"
                    required
                    disabled={disabled || editing || form.recordOnly}
                    value={form.salesStatus}
                    onChange={(value) => onChange("salesStatus", value)}
                  >
                    {(auction
                      ? (["출하 완료", "작성중"] as const)
                      : (["작성중", "출고 완료"] as const)
                    ).map((status) => (
                      <option key={status} value={status}>
                        {status === "작성중"
                          ? salesDispatchLabel(status, form.salesType)
                          : status}
                      </option>
                    ))}
                  </SelectField>
                  <TextField
                    label="메모"
                    placeholder="전표에 인쇄됨"
                    review={reviewFor("SLIP_MEMO")}
                    disabled={disabled}
                    value={form.memo}
                    onChange={(value) => onChange("memo", value)}
                  />
                  <TextField
                    label="내부 메모"
                    placeholder="인쇄 안 됨"
                    maxLength={1000}
                    disabled={disabled}
                    value={form.internalMemo}
                    onChange={(value) => onChange("internalMemo", value)}
                  />
                </CardRow>
              </CardFields>
            </fieldset>
            {reviewActions ? (
              <PhoneReviewLines
                entries={entries.filter(
                  (entry) => salesReviewItems(form, entry).length === 0,
                )}
                actions={reviewActions}
                disabled={disabled}
              />
            ) : null}
            <p className="mt-2 text-sm break-keep text-muted-foreground">
              {editing
                ? `${auction ? "경매 판매" : "일반 판매"} · ${form.recordOnly ? "기록만 등록" : "난 묶음 연결"}`
                : form.recordOnly
                  ? "이미 끝난 판매·출하를 재고 변경 없이 기록합니다. 등록한 전표는 다시 등록하지 마세요."
                  : "난 묶음을 고르고 출고·출하 상태에 따라 재고에 반영합니다."}
            </p>
          </div>
          <section aria-label="판매 품목">
            <div className="flex min-h-12 items-center gap-2 border-b border-border px-3 py-1.5">
              <h3 className="text-base font-semibold">판매 품목</h3>
              {noItems ? null : (
                <span className="text-sm text-muted-foreground tabular-nums">
                  {form.items.length}건 · {totalQuantity.toLocaleString()}분
                </span>
              )}
              <span className="ml-auto">
                {!form.recordOnly ? (
                  groupSelect
                ) : editing ? null : (
                  <Button
                    variant="outline"
                    className="h-9 gap-1 px-3"
                    disabled={disabled}
                    onClick={() => {
                      onAddItem(-1);
                      setOpenItem(form.items.length);
                    }}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    품목 추가
                  </Button>
                )}
              </span>
            </div>
            {noItems ? (
              <p className="px-3 py-8 text-center text-[0.9375rem] break-keep text-muted-foreground">
                난 묶음을 고르면 품목이 줄로 들어옵니다.
              </p>
            ) : (
              <ol>
                {order.map((index, at) => (
                  <PhoneSlipItemRow
                    key={index}
                    form={form}
                    item={form.items[index]}
                    index={index}
                    number={at + 1}
                    reasons={reviewsOf(index).map(salesReviewLine)}
                    onOpen={() => setOpenItem(index)}
                  />
                ))}
              </ol>
            )}
          </section>
          {after}
        </div>
        <footer className="shrink-0 border-t border-border bg-white px-3 pt-2 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          {errorMessage ? (
            <p
              role="alert"
              className="-mx-3 -mt-2 mb-2 bg-destructive-soft px-3 py-2 text-sm break-keep text-destructive"
            >
              {errorMessage}
            </p>
          ) : null}
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <p
              role="status"
              className="min-w-0 font-semibold break-keep text-warning"
            >
              {disabled
                ? null
                : (missing ??
                  problem ??
                  allocationIssue ??
                  (entries.length
                    ? `확인할 것이 ${entries.length}개 남았습니다`
                    : null))}
            </p>
            {auction ? null : (
              <p className="shrink-0 tabular-nums">
                합계{" "}
                <strong className="text-lg font-semibold">
                  {totalAmount.toLocaleString()}원
                </strong>
              </p>
            )}
          </div>
          <Button
            className="mt-1.5 h-12 w-full text-base"
            disabled={saving || blocked}
            type="submit"
          >
            {saving
              ? pendingLabel
              : (submitLabel ??
                (editing
                  ? "판매 전표 수정"
                  : auction
                    ? "경매 출하 전표 저장"
                    : "판매 전표 저장"))}
          </Button>
        </footer>
      </form>
      {openItem != null && openGroup ? (
        <PhoneSlipItemSheet
          form={form}
          index={openItem}
          group={openGroup}
          position={openAt + 1}
          total={order.length}
          editable={!editing}
          disabled={disabled}
          photo={photo}
          reviews={
            reviewActions ? (
              <PhoneReviewLines
                entries={reviewsOf(openItem)}
                actions={reviewActions}
                disabled={disabled}
              />
            ) : null
          }
          onConfirmReview={onConfirmReview}
          onConnectGroups={onConnectGroups}
          onAddItem={onAddItem}
          onRemoveItem={onRemoveItem}
          onUpdateItem={onUpdateItem}
          onRemoveGroup={onRemoveGroup}
          onAutomaticAllocation={onAutomaticAllocation}
          onResetAllocation={onResetAllocation}
          onAllocationChange={onAllocationChange}
          onNext={
            openAt < order.length - 1
              ? () => setOpenItem(order[openAt + 1])
              : undefined
          }
          onOpenItem={setOpenItem}
          onClose={() => setOpenItem(null)}
        />
      ) : null}
    </ActiveReviewContext>
  );
  if (embedded) return content;

  return (
    <Dialog
      open
      saving={saving}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        phoneScreen={
          editing
            ? { title: "전표 수정", back: "전표 상세" }
            : { title: "전표 작성", back: "전표 목록" }
        }
        onEscapeKeyDown={(event) => {
          if (saving) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (saving) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current?.focus();
        }}
      >
        {content}
      </DialogContent>
    </Dialog>
  );
}

/** Short on the screen, and the whole name for screen readers. */
function TypeLabel({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <span className="sr-only"> 판매</span>
    </>
  );
}
