"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { FormField } from "@/shared/ui/FormField";
import { cn } from "@/shared/lib/cn";
import { DialogFrame, DialogNotice, FactItem } from "@/shared/ui/DialogFrame";
import { cardClassName, CardFields, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import {
  addedRowAmounts,
  addedRowValues,
  EMPTY_ADDED_ROW,
  existingRowMessage,
  type AddedRowDraft,
} from "../../lib/collectedRows";
import {
  Change,
  ChangesSection,
  ReasonField,
} from "../common/CorrectionDialogParts";
import { CollectedAuctionSourcePanel } from "./CollectedAuctionSourcePanel";
import {
  numberLabel,
  type Group,
  type Result,
} from "./collectedAuctionDisplay";
import {
  addCollectedAuctionResult,
  addedRowPreviewOptions,
  type CollectedAuctionReviewDetail as Review,
} from "./collectedAuctionReviewQueries";

const fields: {
  key: keyof AddedRowDraft;
  name: string;
  required?: boolean;
  maxLength?: number;
  min?: number;
  hint?: string;
}[] = [
  { key: "auctionNumber", name: "경매번호", required: true, maxLength: 50 },
  { key: "itemName", name: "품종", required: true, maxLength: 150 },
  { key: "grade", name: "등급", maxLength: 100 },
  { key: "quantity", name: "수량", required: true, min: 1 },
  { key: "unitPrice", name: "단가", required: true, min: 0, hint: "유찰은 0" },
];

/** 판독에서 빠진 결과 줄을 결과표 사진을 보며 추가한다. */
export function CollectedAuctionAddRowDialog({
  group,
  documents,
  selected,
  onSaved,
  onClose,
  onRestoreFocus,
}: {
  group: Group & { auctionDate: string; auctionHouseId: number };
  documents: ReadonlyMap<string, Result[]>;
  /** 보고 있던 줄의 결과지와 쪽을 먼저 연다. */
  selected?: Result;
  onSaved: (review: Review) => void;
  onClose: () => void;
  onRestoreFocus: () => void;
}) {
  const formId = useId();
  const [draft, setDraft] = useState(EMPTY_ADDED_ROW);
  const [reason, setReason] = useState("");
  const day = {
    auctionHouseId: group.auctionHouseId,
    auctionDate: group.auctionDate,
  };
  const amounts = addedRowAmounts(draft);
  const values = addedRowValues(draft);
  const preview = useQuery({
    ...addedRowPreviewOptions(amounts && { ...day, ...amounts }),
    placeholderData: keepPreviousData,
  });
  const save = useMutation({
    mutationFn: (row: NonNullable<typeof values>) =>
      addCollectedAuctionResult({ ...day, ...row, reason: reason.trim() }),
    onSuccess: onSaved,
    onError: () => void preview.refetch(),
  });
  const counted = amounts ? preview.data : undefined;
  const existing = existingRowMessage(counted?.existing);
  // Until the server has answered for these values, saving would skip what the person sees.
  const checked =
    preview.isSuccess && !preview.isPlaceholderData && existing === undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (values && checked && reason.trim()) save.mutate(values);
  }

  return (
    <DialogFrame
      context={`${group.auctionDate} · ${group.auctionHouseName ?? "경매장 미확인"}`}
      title="결과 줄 추가"
      form
      error={
        existing ??
        save.error?.message ??
        (amounts ? preview.error?.message : undefined)
      }
      closeLabel="돌아가기"
      width="max-w-6xl"
      saving={save.isPending}
      onClose={onClose}
      returnFocus={onRestoreFocus}
      actions={
        <Button
          type="submit"
          form={formId}
          disabled={!values || !checked || !reason.trim() || save.isPending}
        >
          추가
        </Button>
      }
    >
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div
          className={cn(
            cardClassName,
            "flex h-[32rem] min-w-0 flex-col p-1.5 max-lg:h-72",
          )}
        >
          <CollectedAuctionSourcePanel
            documents={documents}
            selected={selected}
            numberedDocuments
            toggle={null}
          />
        </div>
        <form id={formId} className="min-w-0" onSubmit={submit}>
          <CardFields>
            <CardRow columns={2}>
              {fields.map(({ key, name, required, maxLength, min, hint }) => (
                <FormField
                  key={key}
                  label={name}
                  required={required}
                  hint={hint}
                >
                  <Input
                    type={min === undefined ? "text" : "number"}
                    min={min}
                    required={required}
                    maxLength={maxLength}
                    value={draft[key]}
                    onChange={(event) =>
                      setDraft({ ...draft, [key]: event.target.value })
                    }
                  />
                </FormField>
              ))}
              <FormField label="판매금액" hint="수량 × 단가">
                <output className="flex min-h-10 items-center font-medium tabular-nums">
                  {counted ? numberLabel(counted.saleAmount, "원") : "–"}
                </output>
              </FormField>
            </CardRow>
          </CardFields>
          <CardFields>
            <CardRow>
              <ReasonField
                label="추가 사유"
                value={reason}
                onChange={setReason}
              />
            </CardRow>
          </CardFields>
          {existing ? null : !amounts ? (
            <DialogNotice>
              경매번호·수량·단가를 입력하면 바뀌는 내용을 볼 수 있습니다.
            </DialogNotice>
          ) : preview.error ? null : (
            <ChangesSection
              title="저장하면 이렇게 바뀝니다"
              loading={preview.isPending || preview.isPlaceholderData}
            >
              {counted && (
                <>
                  <Change
                    name="묶음 합계"
                    before={numberLabel(counted.groupTotalBefore)}
                    after={numberLabel(counted.groupTotalAfter, "원")}
                  />
                  <FactItem label="이 줄의 상태">매칭 대기</FactItem>
                </>
              )}
            </ChangesSection>
          )}
          <DialogNotice>
            같은 경매번호가 이미 있으면 추가할 수 없습니다. 나중에 결과표를 다시
            읽어 같은 번호가 나와도 두 줄이 되지 않습니다.
          </DialogNotice>
        </form>
      </div>
    </DialogFrame>
  );
}
