import type { SubmitEvent, ReactNode } from "react";
import { useState } from "react";
import { Pencil, Save, X } from "lucide-react";
import type { BusinessPartner } from "@/entities/farm/types";
import {
  DetailActionButton,
  DetailCard,
  DetailEmpty,
  DetailField,
  DetailFields,
  DetailHeader,
} from "@/shared/ui/DetailCard";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type { BusinessPartnerForm } from "../../model/types";
import { TextField } from "../common/FormFields";
import { PartnerAliasField } from "./PartnerAliasField";
import { Button } from "@/shared/ui/primitives/button";

export type BusinessPartnerDetailMode = "read" | "basic" | "print";

export function BusinessPartnerEditSection({
  partner,
  form,
  saving,
  mode,
  onChange,
  onModeChange,
  errorMessage,
  children,
  onSubmit,
}: {
  partner: BusinessPartner | null;
  form: BusinessPartnerForm;
  saving: boolean;
  mode: BusinessPartnerDetailMode;
  onChange: <K extends keyof BusinessPartnerForm>(
    field: K,
    value: BusinessPartnerForm[K],
  ) => void;
  onModeChange: (mode: BusinessPartnerDetailMode) => void;
  errorMessage: string | null;
  children?: ReactNode;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => boolean | Promise<boolean>;
}) {
  const [saved, setSaved] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    setSaved(false);
    const result = await onSubmit(event);
    setSaved(result);
    if (result) onModeChange("read");
  }

  function change<K extends keyof BusinessPartnerForm>(
    field: K,
    value: BusinessPartnerForm[K],
  ) {
    setSaved(false);
    onChange(field, value);
  }

  if (!partner) {
    return <DetailEmpty>상세 정보를 확인할 거래처를 선택하세요.</DetailEmpty>;
  }

  return (
    <DetailCard>
      <DetailHeader
        meta={[`거래처 #${partner.id}`, partnerTypeLabel(partner.partnerType)]}
        title={partner.name}
        status={
          mode === "read" ? null : (
            <StatusBadge tone="blue">
              {mode === "basic" ? "기본 정보 수정 중" : "인쇄 설정 수정 중"}
            </StatusBadge>
          )
        }
        primaryAction={
          mode === "read" ? (
            <DetailActionButton
              icon={Pencil}
              onClick={() => onModeChange("basic")}
            >
              기본 정보 수정
            </DetailActionButton>
          ) : (
            <DetailActionButton icon={X} onClick={() => onModeChange("read")}>
              취소
            </DetailActionButton>
          )
        }
        actions={
          mode === "read" ? (
            <DetailActionButton
              icon={Pencil}
              onClick={() => onModeChange("print")}
            >
              인쇄 설정 수정
            </DetailActionButton>
          ) : null
        }
      />

      <div className="space-y-3 px-3 py-2">
        {errorMessage ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {errorMessage}
          </p>
        ) : saved ? (
          <p className="rounded-md bg-secondary px-3 py-2 text-xs font-semibold text-[#246b38]">
            거래처 정보 저장 완료
          </p>
        ) : null}

        {mode === "basic" ? (
          <form className="space-y-3" onSubmit={submit}>
            <label className="block text-sm font-semibold text-[#415047]">
              거래처 유형
              <select
                className={controlClass}
                value={form.partnerType}
                onChange={(event) =>
                  change(
                    "partnerType",
                    event.target.value as BusinessPartnerForm["partnerType"],
                  )
                }
              >
                <option value="WHOLESALE">도매</option>
                <option value="RETAIL">소매</option>
                <option value="AUCTION_HOUSE">경매장</option>
              </select>
            </label>
            <TextField
              label="거래처명"
              required
              value={form.name}
              onChange={(value) => change("name", value)}
            />
            <PartnerAliasField
              value={form.alias}
              onChange={(value) => change("alias", value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="대표자"
                value={form.ownerName}
                onChange={(value) => change("ownerName", value)}
              />
              <TextField
                label="전화번호"
                value={form.phone}
                onChange={(value) => change("phone", value)}
              />
            </div>
            <TextField
              label="주소"
              value={form.address}
              onChange={(value) => change("address", value)}
            />
            <TextField
              label="메모"
              value={form.memo}
              onChange={(value) => change("memo", value)}
            />
            <div className="flex justify-end">
              <Button
                className="gap-1.5 px-3 text-xs"
                type="submit"
                disabled={saving}
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "저장 중" : "정보 저장"}
              </Button>
            </div>
          </form>
        ) : mode === "print" ? (
          children
        ) : (
          <section>
            <SectionTitle>기본 정보</SectionTitle>
            <DetailFields inset={false} className="mt-2">
              <DetailField label="별칭" value={partner.alias} span="full" />
              <DetailField label="대표자" value={partner.ownerName} />
              <DetailField label="전화번호" value={partner.phone} />
              <DetailField label="주소" value={partner.address} span="full" />
              <DetailField label="메모" value={partner.memo} span="full" />
            </DetailFields>
            {children ? (
              <div className="mt-3 border-t border-border-subtle pt-3">
                {children}
              </div>
            ) : null}
          </section>
        )}
      </div>
    </DetailCard>
  );
}

const controlClass =
  "mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-sm";

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-sm font-bold text-[#26342b]">{children}</h3>;
}

function partnerTypeLabel(type: BusinessPartner["partnerType"]) {
  if (type === "AUCTION_HOUSE") return "경매장";
  if (type === "RETAIL") return "소매";
  return "도매";
}
