import { useId, type SubmitEvent } from "react";
import type { BusinessPartnerForm } from "../../model/types";
import { TextField } from "../common/FormFields";
import { PartnerAliasField } from "./PartnerAliasField";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import {
  CardCell,
  CardFields,
  CardHint,
  CardRow,
  SegmentedRadio,
} from "@/shared/ui/CardFields";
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
        <div>
          <CardFields>
            <CardRow columns={2}>
              <TextField
                label="거래처명"
                required
                value={form.name}
                onChange={(value) => onChange("name", value)}
              />
              <CardCell label="유형">
                <SegmentedRadio
                  label="거래처 유형"
                  value={form.partnerType}
                  options={[
                    { value: "WHOLESALE", label: "도매" },
                    { value: "RETAIL", label: "소매" },
                    { value: "AUCTION_HOUSE", label: "경매장" },
                  ]}
                  onChange={(value) => onChange("partnerType", value)}
                />
              </CardCell>
            </CardRow>
            <CardRow>
              <PartnerAliasField
                brief
                value={form.alias}
                onChange={(value) => onChange("alias", value)}
              />
            </CardRow>
            <CardRow columns={2}>
              <TextField
                label="대표자"
                value={form.ownerName}
                onChange={(value) => onChange("ownerName", value)}
              />
              <TextField
                label="전화번호"
                value={form.phone}
                onChange={(value) => onChange("phone", value)}
              />
            </CardRow>
            <CardRow>
              <TextField
                label="주소"
                value={form.address}
                onChange={(value) => onChange("address", value)}
              />
            </CardRow>
            <CardRow>
              <TextField
                label="메모"
                value={form.memo}
                onChange={(value) => onChange("memo", value)}
              />
            </CardRow>
          </CardFields>
          <CardHint>
            별칭은 쉼표로 여러 개 적을 수 있고, 사진 전표에서 거래처를 찾을 때
            함께 씁니다.
          </CardHint>
        </div>
      </form>
    </DialogFrame>
  );
}
