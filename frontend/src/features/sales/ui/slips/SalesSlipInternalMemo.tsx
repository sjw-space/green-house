"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import type { SalesSlip } from "@/entities/farm/types";
import { DetailNote } from "@/shared/ui/DetailCard";
import { FormField } from "@/shared/ui/FormField";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { nullableText } from "../../lib/salesForm";
import { DialogFrame } from "../common/CorrectionDialogParts";
import { updateSlipInternalMemo } from "./salesSlipCorrectionQueries";

/** 인쇄되지 않는 농장 내부용 메모. 완료한 전표에서도 사유 없이 고친다. */
export function SalesSlipInternalMemo({
  salesSlip,
  onSaved,
}: {
  salesSlip: SalesSlip;
  onSaved: (salesSlip: SalesSlip) => void;
}) {
  const [editing, setEditing] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <DetailNote
        label="내부 메모"
        hint="인쇄 안 됨"
        value={salesSlip.internalMemo}
        className="bg-warning-soft/50"
        action={
          <button
            ref={opener}
            type="button"
            aria-label={
              salesSlip.internalMemo ? "내부 메모 고치기" : "내부 메모 쓰기"
            }
            className="shrink-0 text-xs leading-5 font-semibold text-primary-strong hover:underline max-lg:-my-2 max-lg:px-2 max-lg:py-2"
            onClick={() => setEditing(true)}
          >
            {salesSlip.internalMemo ? "고치기" : "쓰기"}
          </button>
        }
      />
      {editing && (
        <InternalMemoDialog
          salesSlip={salesSlip}
          onSaved={(saved) => {
            onSaved(saved);
            setEditing(false);
          }}
          onClose={() => setEditing(false)}
          onRestoreFocus={() => opener.current?.focus()}
        />
      )}
    </>
  );
}

function InternalMemoDialog({
  salesSlip,
  onSaved,
  onClose,
  onRestoreFocus,
}: {
  salesSlip: SalesSlip;
  onSaved: (salesSlip: SalesSlip) => void;
  onClose: () => void;
  onRestoreFocus: () => void;
}) {
  const formId = useId();
  const [memo, setMemo] = useState(salesSlip.internalMemo ?? "");
  const save = useMutation({
    mutationFn: () => updateSlipInternalMemo(salesSlip.id, nullableText(memo)),
    onSuccess: onSaved,
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }
  return (
    <DialogFrame
      eyebrow={`전표 #${salesSlip.id} · ${salesSlip.partner.name}`}
      title="내부 메모"
      form
      saving={save.isPending}
      onClose={onClose}
      onRestoreFocus={onRestoreFocus}
      actions={
        <Button type="submit" form={formId} disabled={save.isPending}>
          저장
        </Button>
      }
    >
      <form id={formId} className="space-y-3" onSubmit={submit}>
        <FormField
          label="내부 메모"
          hint="인쇄되지 않습니다. 사진과 다르게 입력한 이유 등을 적어두세요."
        >
          <Textarea
            className="max-lg:text-base"
            maxLength={1000}
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
          />
        </FormField>
        <InlineError>{save.error?.message}</InlineError>
      </form>
    </DialogFrame>
  );
}
