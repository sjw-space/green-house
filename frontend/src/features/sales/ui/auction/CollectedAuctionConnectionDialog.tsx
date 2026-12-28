"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { salesHref } from "@/shared/config/routes";
import { MOBILE_DETAIL_LINK } from "@/shared/lib/mobileDetailLink";
import { FormField } from "@/shared/ui/FormField";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import {
  blockerCards,
  correctionDraft,
  correctionValues,
  isStaleConnection,
  relinkIssueMessage,
  STALE_CONNECTION_CARD,
  type BlockerCard,
  type CorrectionDraft,
} from "../../lib/collectedConnection";
import { label, numberLabel, type Result } from "./collectedAuctionDisplay";
import {
  correctCollectedAuctionResult,
  correctionPreviewOptions,
  unlinkCollectedAuctionResult,
  unlinkPreviewOptions,
  type CollectedAuctionReviewDetail as Review,
  type ConnectionChangePreview as Preview,
} from "./collectedAuctionReviewQueries";

export type ConnectionTask = "unlink" | "correct";

export type OpenConnectionTask = (
  trigger: HTMLButtonElement,
  task: ConnectionTask,
  row: Result,
  review: Review,
) => void;

type TaskProps = {
  resultId: number;
  /** 창을 열 때 보고 있던 내용. 그 사이 바뀌면 서버가 거절한다. */
  review: Review;
  onSaved: (review: Review) => void;
  onRefresh: () => void;
  onClose: () => void;
  onRestoreFocus: () => void;
};

/** 연결된 결과 줄의 연결 취소와 값 정정. 막힌 줄이면 이유와 먼저 할 일을 보여준다. */
export function CollectedAuctionConnectionDialog({
  task,
  ...props
}: TaskProps & { task: ConnectionTask }) {
  return task === "unlink" ? (
    <UnlinkDialog {...props} />
  ) : (
    <CorrectionDialog {...props} />
  );
}

function UnlinkDialog({
  resultId,
  review,
  onSaved,
  onRefresh,
  onClose,
  onRestoreFocus,
}: TaskProps) {
  const formId = useId();
  const [reason, setReason] = useState("");
  const revision = review.connection?.revision ?? 0;
  const preview = useQuery(unlinkPreviewOptions(resultId, revision));
  const save = useMutation({
    mutationFn: () =>
      unlinkCollectedAuctionResult(resultId, {
        linkRevision: revision,
        reason: reason.trim(),
      }),
    onSuccess: onSaved,
    onError: () => void preview.refetch(),
  });
  const cards = blockedBy(review, preview.data, save.error, preview.error);
  if (cards.length)
    return (
      <DialogFrame
        eyebrow="막힌 이유와 먼저 할 일을 알려줍니다"
        title="지금은 취소할 수 없습니다"
        onClose={onClose}
        onRestoreFocus={onRestoreFocus}
      >
        <BlockerCards cards={cards} onRefresh={onRefresh} />
      </DialogFrame>
    );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (reason.trim() && preview.data) save.mutate();
  }

  const values = review.values;
  return (
    <DialogFrame
      eyebrow={`경매 결과 ${label(values?.auctionNumber)}`}
      title="이 연결을 취소할까요?"
      form
      saving={save.isPending}
      onClose={onClose}
      onRestoreFocus={onRestoreFocus}
      actions={
        <Button
          type="submit"
          form={formId}
          variant="destructive"
          disabled={!reason.trim() || !preview.data || save.isPending}
        >
          연결 취소
        </Button>
      }
    >
      <form id={formId} className="space-y-4" onSubmit={submit}>
        <div className="rounded-md bg-muted px-3.5 py-3 text-sm">
          <p className="font-bold">
            {label(values?.auctionNumber)} · {label(values?.itemName)}{" "}
            {values?.grade ?? ""} · {numberLabel(values?.quantity, "분")} ×{" "}
            {numberLabel(values?.unitPrice, "원")} ={" "}
            {numberLabel(values?.saleAmount, "원")}
          </p>
          {review.connection?.lots?.map((lot) => (
            <p key={lot.lotId} className="mt-0.5">
              {lot.documentId == null ? "" : `전표 #${lot.documentId} `}(
              {lot.shipmentDate})의 {lotName(lot)}에{" "}
              {numberLabel(lot.quantity, "분")} 연결되어 있습니다.
            </p>
          ))}
        </div>
        <Changes
          title="취소하면 이렇게 바뀝니다"
          preview={preview.data}
          loading={preview.isPending}
          waiting
          extra={
            <Change name="이 결과 줄" before="연결 완료" after="매칭 대기" />
          }
        />
        <ReasonField label="취소 사유" value={reason} onChange={setReason} />
        <p className="text-sm text-muted-foreground">
          이 줄은 자동 매칭에서 빠집니다. 다시 연결하려면 매칭 화면에서 직접
          고릅니다. 취소한 기록은 남습니다.
        </p>
        <InlineError>
          {save.error?.message ?? preview.error?.message}
        </InlineError>
      </form>
    </DialogFrame>
  );
}

const correctionFields: {
  key: Exclude<keyof CorrectionDraft, "memo">;
  name: string;
  required?: boolean;
  maxLength?: number;
  numeric?: boolean;
}[] = [
  { key: "itemName", name: "품종", required: true, maxLength: 150 },
  { key: "grade", name: "등급", maxLength: 100 },
  { key: "shipmentDate", name: "출하일" },
  { key: "quantity", name: "수량", required: true, numeric: true },
  { key: "unitPrice", name: "단가", numeric: true },
  { key: "saleAmount", name: "판매금액", required: true, numeric: true },
];

const input =
  "h-10 w-full min-w-0 rounded-md border border-input bg-white px-3 text-sm font-normal text-foreground max-lg:text-base";

function CorrectionDialog({
  resultId,
  review,
  onSaved,
  onRefresh,
  onClose,
  onRestoreFocus,
}: TaskProps) {
  const formId = useId();
  const [draft, setDraft] = useState(() => correctionDraft(review.values));
  const [reason, setReason] = useState("");
  const [relink, setRelink] = useState(true);
  const read = correctionDraft(review.source);
  const revision = review.connection?.revision ?? 0;
  const observationId = review.observationId ?? 0;
  const values = correctionValues(draft);
  const preview = useQuery({
    ...correctionPreviewOptions(
      resultId,
      values && { ...values, observationId, linkRevision: revision, relink },
    ),
    placeholderData: keepPreviousData,
  });
  const save = useMutation({
    mutationFn: (data: NonNullable<typeof values>) =>
      correctCollectedAuctionResult(resultId, {
        ...data,
        observationId,
        linkRevision: revision,
        relink,
        reason: reason.trim(),
      }),
    onSuccess: onSaved,
    onError: () => void preview.refetch(),
  });
  const cards = blockedBy(review, preview.data, save.error, preview.error);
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

  // Until the server has answered for these values, saving would skip what the person sees.
  const checked =
    values != null &&
    preview.isSuccess &&
    !preview.isPlaceholderData &&
    preview.data.relinkIssue == null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (values && checked && reason.trim()) save.mutate(values);
  }

  const slips = [
    ...new Set(
      review.connection?.lots?.flatMap(({ documentId }) =>
        documentId == null ? [] : [`#${documentId}`],
      ),
    ),
  ].join(", ");
  return (
    <DialogFrame
      eyebrow={`경매 결과 ${label(review.values?.auctionNumber)}`}
      title="판독값 정정"
      form
      wide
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
      <form id={formId} className="space-y-4" onSubmit={submit}>
        <p className="rounded-md bg-info-soft px-3.5 py-3 text-sm font-semibold text-info">
          이 줄은 전표 {slips}에 연결되어 있습니다. 저장하면 연결을 취소하고
          값을 고칩니다.
        </p>
        <div className="grid grid-cols-3 gap-x-3 gap-y-3 max-lg:grid-cols-2">
          {correctionFields.map(
            ({ key, name, required, maxLength, numeric }) => {
              const changed = draft[key].trim() !== read[key];
              return (
                <FormField
                  key={key}
                  label={name}
                  required={required}
                  hint={
                    changed ? (
                      <span className="text-xs font-semibold text-warning">
                        판독값 {readText(read[key], numeric)}
                      </span>
                    ) : null
                  }
                >
                  <input
                    className={`${input} ${changed ? "border-warning bg-warning-soft/40" : ""}`}
                    type={
                      key === "shipmentDate"
                        ? "date"
                        : numeric
                          ? "number"
                          : "text"
                    }
                    min={numeric ? (key === "quantity" ? 1 : 0) : undefined}
                    required={required}
                    maxLength={maxLength}
                    value={draft[key]}
                    onChange={(event) =>
                      setDraft({ ...draft, [key]: event.target.value })
                    }
                  />
                </FormField>
              );
            },
          )}
          <FormField label="메모" className="col-span-full">
            <input
              className={input}
              maxLength={1000}
              value={draft.memo}
              onChange={(event) =>
                setDraft({ ...draft, memo: event.target.value })
              }
            />
          </FormField>
        </div>
        <ReasonField label="정정 사유" value={reason} onChange={setReason} />
        <label className="flex min-h-9 items-center gap-2.5 text-sm font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={relink}
            onChange={(event) => setRelink(event.target.checked)}
          />
          고친 뒤 같은 출하 품목에 다시 연결
        </label>
        {!relink && (
          <p className="text-sm text-muted-foreground">
            값만 고치고 매칭 대기로 둡니다. 자동 매칭에서 빠지므로 매칭 화면에서
            직접 연결합니다.
          </p>
        )}
        {values == null ? (
          <p className="text-sm text-muted-foreground">
            품종·수량·판매금액을 모두 입력하면 바뀌는 내용을 볼 수 있습니다.
          </p>
        ) : preview.data?.relinkIssue ? (
          <InlineError>
            {relinkIssueMessage(preview.data.relinkIssue)}
          </InlineError>
        ) : preview.error ? null : (
          <Changes
            title="저장하면 이렇게 바뀝니다"
            preview={preview.data}
            loading={preview.isPending || preview.isPlaceholderData}
            waiting={!relink}
          />
        )}
        <InlineError>
          {save.error?.message ?? (values && preview.error?.message)}
        </InlineError>
      </form>
    </DialogFrame>
  );
}

function readText(value: string, numeric: boolean | undefined) {
  if (!value) return "없음";
  return numeric ? Number(value).toLocaleString("ko-KR") : value;
}

function blockedBy(
  review: Review,
  preview: Preview | undefined,
  ...errors: (Error | null)[]
) {
  const connection = review.connection;
  if (
    errors.some(isStaleConnection) ||
    (preview && preview.revision !== connection?.revision)
  )
    return [STALE_CONNECTION_CARD];
  return blockerCards(preview?.blockers ?? connection?.blockers ?? []);
}

/**
 * The one window of a task. The form and the reasons it is blocked share it, so a form that turns
 * out to be blocked does not close and open another window.
 */
function DialogFrame({
  eyebrow,
  title,
  form = false,
  wide = false,
  saving = false,
  onClose,
  onRestoreFocus,
  actions,
  children,
}: {
  eyebrow: string;
  title: string;
  /** Ask before dropping what was entered. */
  form?: boolean;
  wide?: boolean;
  saving?: boolean;
  onClose: () => void;
  onRestoreFocus: () => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog
      open
      saving={saving}
      confirmDiscard={form}
      onOpenChange={(open) => !open && !saving && onClose()}
    >
      <DialogContent
        className={`flex max-h-[calc(100dvh-2rem)] flex-col rounded-md ${wide ? "max-w-2xl" : "max-w-xl"}`}
        phoneSheet={{ title }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <header className="shrink-0 border-b border-border-subtle px-5 py-4 pr-14 max-lg:hidden">
          <DialogDescription className="text-sm font-semibold text-muted-foreground">
            {eyebrow}
          </DialogDescription>
          <DialogTitle className="mt-0.5 text-xl font-bold">
            {title}
          </DialogTitle>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 max-lg:px-4">
          {children}
        </div>
        <DialogActions
          flush
          className="flex shrink-0 justify-end gap-2 border-t border-border-subtle px-5 py-3"
        >
          <Button
            type="button"
            variant="outline"
            className={actions ? "max-lg:hidden" : undefined}
            disabled={saving}
            onClick={onClose}
          >
            {actions ? "돌아가기" : "닫기"}
          </Button>
          {actions}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function BlockerCards({
  cards,
  onRefresh,
}: {
  cards: BlockerCard[];
  onRefresh: () => void;
}) {
  return (
    <ul className="space-y-3">
      {cards.map(({ key, label: name, text, target }) => (
        <li
          key={key}
          className="space-y-2 rounded-md border border-border px-4 py-3.5"
        >
          <StatusBadge tone="red">{name}</StatusBadge>
          <p className="text-sm">{text}</p>
          {target?.kind === "refresh" && (
            <Button type="button" variant="outline" onClick={onRefresh}>
              {target.label}
            </Button>
          )}
          {target?.kind === "lot" && (
            <Button asChild variant="outline">
              <Link
                href={
                  salesHref("auction", {
                    lotId: target.lotId,
                    ...MOBILE_DETAIL_LINK,
                  }) as Route
                }
              >
                {target.label}
              </Link>
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

function ReasonField({
  label: name,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField label={name} required>
      <input
        className={input}
        required
        maxLength={500}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}

function lotName(lot: { varietyName?: string; grade?: string }) {
  return [lot.varietyName, lot.grade].filter(Boolean).join(" ");
}

/** 서버가 계산한 출하 품목 수량과 전표 금액의 전후. */
function Changes({
  title,
  preview,
  loading,
  waiting,
  extra,
}: {
  title: string;
  preview: Preview | undefined;
  loading: boolean;
  /** 대기 수량도 보여준다. */
  waiting: boolean;
  extra?: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      aria-live="polite"
      aria-busy={loading}
      className={`rounded-md border border-border px-4 py-3 text-sm ${loading ? "opacity-60" : ""}`}
    >
      <h3 className="font-bold">{title}</h3>
      {preview ? (
        <dl className="mt-2 space-y-1.5">
          {preview.lots?.map((lot) => (
            <div key={lot.lotId} className="space-y-1.5">
              <Change
                name={`${lotName(lot)} 판매 수량`}
                before={numberLabel(lot.soldBefore)}
                after={numberLabel(lot.soldAfter, "분")}
              />
              {waiting && (
                <Change
                  name={`${lotName(lot)} 대기 수량`}
                  before={numberLabel(lot.waitingBefore)}
                  after={numberLabel(lot.waitingAfter, "분")}
                />
              )}
            </div>
          ))}
          {preview.documents?.map((document) => (
            <Change
              key={document.documentId}
              name={`전표 #${document.documentId} 금액`}
              before={numberLabel(document.before)}
              after={numberLabel(document.after, "원")}
            />
          ))}
          {extra}
        </dl>
      ) : (
        <p className="mt-2 text-muted-foreground">
          {loading ? "바뀌는 내용을 계산하고 있습니다." : "–"}
        </p>
      )}
    </section>
  );
}

function Change({
  name,
  before,
  after,
}: {
  name: string;
  before: string;
  after: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0 text-foreground-subtle">{name}</dt>
      <dd className="shrink-0 tabular-nums">
        <del className="mr-1.5 text-muted-foreground">
          <span className="sr-only">변경 전 </span>
          {before}
        </del>
        <ins className="font-bold text-amber-800 no-underline">
          <span className="sr-only">변경 후 </span>
          {after}
        </ins>
      </dd>
    </div>
  );
}
