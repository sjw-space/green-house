import { useId, type SubmitEvent } from "react";
import type { BusinessPartnerForm } from "../../model/types";
import { TextField } from "../common/FormFields";
import { PartnerAliasField } from "./PartnerAliasField";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import {
  CardFields,
  CardHint,
  CardMainInput,
  CardRow,
  SegmentedRadio,
  cardClassName,
} from "@/shared/ui/CardFields";
import { cn } from "@/shared/lib/cn";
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
      <form
        id={formId}
        className="space-y-3 max-lg:space-y-2.5"
        onSubmit={onSubmit}
      >
        <div
          className={cn(
            cardClassName,
            "flex items-center gap-4 py-[7px] pr-2 pl-[15px] max-lg:flex-col max-lg:items-stretch max-lg:gap-2.5 max-lg:bg-transparent max-lg:p-0 max-lg:shadow-none",
          )}
        >
          <span
            className={cn(
              "flex min-w-0 flex-1 max-lg:rounded-sm max-lg:bg-white max-lg:px-[15px] max-lg:py-2",
              "max-lg:shadow-[0_0_0_1px_rgb(23_37_27/0.06),0_1px_2px_rgb(23_37_27/0.05)]",
            )}
          >
            <CardMainInput
              aria-label="거래처명"
              className="h-[34px] w-full text-lg! max-lg:h-10 max-lg:text-xl!"
              placeholder="거래처 이름"
              required
              type="text"
              value={form.name}
              onChange={(event) => onChange("name", event.target.value)}
            />
          </span>
          <SegmentedRadio
            className="max-lg:w-full max-lg:[&>label]:h-10 max-lg:[&>label]:flex-1 lg:[&>label]:h-7.5"
            label="거래처 유형"
            value={form.partnerType}
            options={[
              { value: "WHOLESALE", label: "도매" },
              { value: "RETAIL", label: "소매" },
              { value: "AUCTION_HOUSE", label: "경매장" },
            ]}
            onChange={(value) => onChange("partnerType", value)}
          />
        </div>
        <div>
          <CardFields>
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
