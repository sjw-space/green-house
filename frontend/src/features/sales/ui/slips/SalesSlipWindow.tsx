"use client";

import { useId, type ComponentProps } from "react";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { Button } from "@/shared/ui/primitives/button";
import { salesSlipMissing } from "../../lib/salesForm";
import type { SalesSlipCreateForm } from "./SalesSlipCreateForm";
import { SalesSlipFields } from "./SalesSlipFields";
import { SalesSlipTotals } from "./SalesSlipTotals";

/**
 * The window for writing or changing a slip on wide screens, in the order of the paper slip: who
 * and when, the items as one table, the total. Only the table scrolls. Phones have
 * `SalesSlipCreateForm`.
 */
export function SalesSlipWindow({
  errorMessage,
  form,
  mode,
  saving,
  totalAmount,
  allocationIssue,
  onCancel,
  onSubmit,
  ...fields
}: Omit<
  ComponentProps<typeof SalesSlipCreateForm>,
  | "embedded"
  | "readOnly"
  | "submitLabel"
  | "pendingLabel"
  | "onConnectGroups"
  | "onConfirmReview"
>) {
  const formId = useId();
  const auction = form.salesType === "AUCTION";
  const editing = mode === "edit";
  const missing = salesSlipMissing(form);
  // While something is still to be chosen, the line beside the buttons says so.
  const issue = missing ? null : allocationIssue;
  const typeLabel = auction ? "경매 판매" : "일반 판매";
  return (
    <DialogFrame
      title={editing ? "전표 수정" : "전표 작성"}
      context={
        editing
          ? `${typeLabel} · ${form.recordOnly ? "기록만 등록" : "난 묶음 연결"}`
          : undefined
      }
      width="max-w-6xl lg:h-[calc(100dvh-2rem)] lg:max-h-[56rem]"
      saving={saving}
      onClose={onCancel}
      error={
        issue || errorMessage ? (
          <>
            {issue ? <span className="block">{issue}</span> : null}
            {errorMessage ? (
              <span className="block">{errorMessage}</span>
            ) : null}
          </>
        ) : null
      }
      note={
        <SalesSlipTotals
          form={form}
          totalAmount={totalAmount}
          missing={missing}
        />
      }
      actions={
        <Button
          type="submit"
          form={formId}
          disabled={saving || missing != null || issue != null}
        >
          {saving
            ? "저장 중"
            : editing
              ? "판매 전표 수정"
              : auction
                ? "경매 출하 전표 저장"
                : "판매 전표 저장"}
        </Button>
      }
    >
      <form
        id={formId}
        aria-busy={saving}
        className="flex h-full min-h-88 flex-col"
        onSubmit={(event) => {
          if (saving) event.preventDefault();
          else onSubmit(event);
        }}
      >
        <SalesSlipFields
          {...fields}
          form={form}
          mode={mode}
          disabled={saving}
        />
      </form>
    </DialogFrame>
  );
}
