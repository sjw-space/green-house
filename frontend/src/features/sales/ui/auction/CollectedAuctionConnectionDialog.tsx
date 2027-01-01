"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import {
  Fragment,
  useId,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { FormField } from "@/shared/ui/FormField";
import { DialogCard, DialogFrame, DialogNotice } from "@/shared/ui/DialogFrame";
import {
  CardFields,
  CardLine,
  CardRow,
  changedCellClassName,
} from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import {
  blockerCards,
  correctionDraft,
  correctionValues,
  isStaleConnection,
  relinkIssueMessage,
  STALE_CONNECTION_CARD,
  type CorrectionDraft,
} from "../../lib/collectedConnection";
import {
  BlockerCards,
  Change,
  ChangesSection,
  ReasonField,
} from "../common/CorrectionDialogParts";
import { label, numberLabel, type Result } from "./collectedAuctionDisplay";
import {
  correctCollectedAuctionResult,
  correctionPreviewOptions,
  excludeCollectedAuctionResult,
  excludePreviewOptions,
  unlinkCollectedAuctionResult,
  unlinkPreviewOptions,
  type CollectedAuctionReviewDetail as Review,
  type ConnectionChangePreview as Preview,
} from "./collectedAuctionReviewQueries";

export type ConnectionTask = "unlink" | "correct" | "exclude";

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

/** 결과 줄의 연결 취소·값 정정·제외. 막힌 줄이면 이유와 먼저 할 일을 보여준다. */
export function CollectedAuctionConnectionDialog({
  task,
  ...props
}: TaskProps & { task: ConnectionTask }) {
  if (task === "unlink") return <UnlinkDialog {...props} />;
  if (task === "exclude") return <ExcludeDialog {...props} />;
  return <CorrectionDialog {...props} />;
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
        context={`경매 결과 ${label(review.values?.auctionNumber)}`}
        title="지금은 취소할 수 없습니다"
        onClose={onClose}
        returnFocus={onRestoreFocus}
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
      context={`경매 결과 ${label(values?.auctionNumber)}`}
      title="이 연결을 취소할까요?"
      facts={rowFacts(values)}
      form
      error={save.error?.message ?? preview.error?.message}
      closeLabel="돌아가기"
      saving={save.isPending}
      onClose={onClose}
      returnFocus={onRestoreFocus}
      actions={
        <Button
          type="submit"
          form={formId}
          variant="destructive-outline"
          disabled={!reason.trim() || !preview.data || save.isPending}
        >
          연결 취소
        </Button>
      }
    >
      <form id={formId} onSubmit={submit}>
        <DialogCard>
          {review.connection?.lots?.map((lot) => (
            <p key={lot.lotId}>
              {lot.documentId == null ? "" : `전표 #${lot.documentId} `}(
              {lot.shipmentDate})의 {lotName(lot)}에{" "}
              {numberLabel(lot.quantity, "분")} 연결되어 있습니다.
            </p>
          ))}
        </DialogCard>
        <Changes
          title="취소하면 이렇게 바뀝니다"
          preview={preview.data}
          loading={preview.isPending}
          waiting
          extra={
            preview.data && (
              <Change name="이 결과 줄" before="연결 완료" after="매칭 대기" />
            )
          }
        />
        <CardFields>
          <CardRow>
            <ReasonField
              label="취소 사유"
              value={reason}
              onChange={setReason}
            />
          </CardRow>
        </CardFields>
        <DialogNotice>
          이 줄은 자동 매칭에서 빠집니다. 다시 연결하려면 매칭 화면에서 직접
          고릅니다. 취소한 기록은 남습니다.
        </DialogNotice>
      </form>
    </DialogFrame>
  );
}

function ExcludeDialog({
  resultId,
  review,
  onSaved,
  onRefresh,
  onClose,
  onRestoreFocus,
}: TaskProps) {
  const formId = useId();
  const [reason, setReason] = useState("");
  const revision = review.connection?.revision;
  const preview = useQuery(excludePreviewOptions(resultId, revision));
  const save = useMutation({
    mutationFn: () =>
      excludeCollectedAuctionResult(resultId, {
        linkRevision: revision,
        reason: reason.trim(),
      }),
    onSuccess: onSaved,
    onError: () => void preview.refetch(),
  });
  const linked = preview.data?.connection ?? undefined;
  const cards = blockedBy(
    review,
    // 연결이 생기거나 없어졌으면 판본이 달라 새로고침을 안내한다.
    preview.data && (linked ?? { revision: undefined }),
    save.error,
    preview.error,
  );
  if (cards.length)
    return (
      <DialogFrame
        context={`경매 결과 ${label(review.values?.auctionNumber)}`}
        title="지금은 제외할 수 없습니다"
        onClose={onClose}
        returnFocus={onRestoreFocus}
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
      context={`경매 결과 ${label(values?.auctionNumber)}`}
      title="이 줄을 제외할까요?"
      facts={rowFacts(values)}
      form
      error={save.error?.message ?? preview.error?.message}
      closeLabel="돌아가기"
      saving={save.isPending}
      onClose={onClose}
      returnFocus={onRestoreFocus}
      actions={
        <Button
          type="submit"
          form={formId}
          variant="destructive-outline"
          disabled={!reason.trim() || !preview.data || save.isPending}
        >
          제외
        </Button>
      }
    >
      <form id={formId} onSubmit={submit}>
        <DialogCard>
          {review.connection
            ? "연결된 줄입니다. 연결 취소까지 함께 처리합니다."
            : "연결되지 않은 줄입니다."}
        </DialogCard>
        <CardFields>
          <CardRow>
            <ReasonField
              label="제외 사유"
              value={reason}
              onChange={setReason}
            />
          </CardRow>
        </CardFields>
        <Changes
          title="제외하면 이렇게 바뀝니다"
          preview={linked}
          loading={preview.isPending}
          waiting
          extra={
            preview.data && (
              <>
                <Change
                  name="묶음 합계"
                  before={numberLabel(preview.data.groupTotalBefore)}
                  after={numberLabel(preview.data.groupTotalAfter, "원")}
                />
                <Change
                  name="매칭"
                  before={linked ? "연결 완료" : "대상"}
                  after="대상에서 빠짐"
                />
              </>
            )
          }
        />
        <DialogNotice>
          지우지 않고 남겨두며, 언제든 되돌릴 수 있습니다.
          {review.connection && " 되돌려도 취소한 연결은 다시 직접 고릅니다."}
        </DialogNotice>
      </form>
    </DialogFrame>
  );
}

function rowFacts(values: Review["values"]) {
  return [
    {
      label: "품종",
      value: [label(values?.itemName), values?.grade].filter(Boolean).join(" "),
    },
    { label: "수량", value: numberLabel(values?.quantity, "분") },
    { label: "단가", value: numberLabel(values?.unitPrice, "원") },
    { label: "금액", value: numberLabel(values?.saleAmount, "원") },
  ];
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
        context={`경매 결과 ${label(review.values?.auctionNumber)}`}
        title="지금은 고칠 수 없습니다"
        onClose={onClose}
        returnFocus={onRestoreFocus}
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
      context={`경매 결과 ${label(review.values?.auctionNumber)}`}
      title="판독값 정정"
      form
      error={
        values && preview.data?.relinkIssue
          ? relinkIssueMessage(preview.data.relinkIssue)
          : (save.error?.message ??
            (values ? preview.error?.message : undefined))
      }
      closeLabel="돌아가기"
      width="max-w-2xl"
      saving={save.isPending}
      onClose={onClose}
      returnFocus={onRestoreFocus}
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
      <form id={formId} onSubmit={submit}>
        <DialogCard>
          이 줄은 전표 {slips}에 연결되어 있습니다. 저장하면 연결을 취소하고
          값을 고칩니다.
        </DialogCard>
        <CardFields>
          <CardRow columns={2}>
            {correctionFields.map(
              ({ key, name, required, maxLength, numeric }) => {
                const changed = draft[key].trim() !== read[key];
                return (
                  <FormField
                    key={key}
                    label={name}
                    required={required}
                    className={changed ? changedCellClassName : undefined}
                    hint={
                      changed ? (
                        <>판독값 {readText(read[key], numeric)}</>
                      ) : null
                    }
                  >
                    <Input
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
          </CardRow>
          <CardRow>
            <FormField label="메모">
              <Input
                maxLength={1000}
                value={draft.memo}
                onChange={(event) =>
                  setDraft({ ...draft, memo: event.target.value })
                }
              />
            </FormField>
          </CardRow>
        </CardFields>
        <CardFields>
          <CardRow>
            <ReasonField
              label="정정 사유"
              value={reason}
              onChange={setReason}
            />
            <CardLine as="label">
              <input
                type="checkbox"
                className="size-4 accent-primary max-lg:size-5"
                checked={relink}
                onChange={(event) => setRelink(event.target.checked)}
              />
              고친 뒤 같은 출하 품목에 다시 연결
            </CardLine>
          </CardRow>
        </CardFields>
        {!relink && (
          <DialogNotice>
            값만 고치고 매칭 대기로 둡니다. 자동 매칭에서 빠지므로 매칭 화면에서
            직접 연결합니다.
          </DialogNotice>
        )}
        {values == null ? (
          <DialogNotice>
            품종·수량·판매금액을 모두 입력하면 바뀌는 내용을 볼 수 있습니다.
          </DialogNotice>
        ) : preview.data?.relinkIssue || preview.error ? null : (
          <Changes
            title="저장하면 이렇게 바뀝니다"
            preview={preview.data}
            loading={preview.isPending || preview.isPlaceholderData}
            waiting={!relink}
          />
        )}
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
  preview: Pick<Preview, "revision" | "blockers"> | undefined,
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
    <ChangesSection title={title} loading={loading}>
      {(preview || extra) && (
        <>
          {preview?.lots?.map((lot, _, lots) => (
            <Fragment key={lot.lotId}>
              <Change
                name={lots.length > 1 ? `${lotName(lot)} 판매` : "판매"}
                before={numberLabel(lot.soldBefore)}
                after={numberLabel(lot.soldAfter, "분")}
              />
              {waiting && (
                <Change
                  name={lots.length > 1 ? `${lotName(lot)} 대기` : "대기"}
                  before={numberLabel(lot.waitingBefore)}
                  after={numberLabel(lot.waitingAfter, "분")}
                />
              )}
            </Fragment>
          ))}
          {preview?.documents?.map((document) => (
            <Change
              key={document.documentId}
              name={`전표 #${document.documentId} 금액`}
              before={numberLabel(document.before)}
              after={numberLabel(document.after, "원")}
            />
          ))}
          {extra}
        </>
      )}
    </ChangesSection>
  );
}
