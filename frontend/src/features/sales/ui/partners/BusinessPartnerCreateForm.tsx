import { useId, type SubmitEvent } from "react";
import type { BusinessPartnerForm } from "../../model/types";
import { BusinessPartnerFields } from "./BusinessPartnerFields";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { Button } from "@/shared/ui/primitives/button";

export function BusinessPartnerCreateForm({
  form,
  saving,
  onChange,
  onClose,
  onDiscard,
  onSubmit,
}: {
  form: BusinessPartnerForm;
  saving: boolean;
  onChange: <K extends keyof BusinessPartnerForm>(
    field: K,
    value: BusinessPartnerForm[K],
  ) => void;
  onClose: () => void;
  onDiscard: () => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}) {
  const formId = useId();
  return (
    <DialogFrame
      title="거래처 등록"
      width="max-w-2xl"
      phoneBack="거래처 목록"
      form
      saving={saving}
      actions={
        <Button disabled={saving} form={formId} type="submit">
          {saving ? "저장 중" : "거래처 저장"}
        </Button>
      }
      onClose={onClose}
      onDiscard={onDiscard}
    >
      <form id={formId} onSubmit={onSubmit}>
        <BusinessPartnerFields form={form} onChange={onChange} />
      </form>
    </DialogFrame>
  );
}
