import type { SubmitEvent, ReactNode } from "react";
import { useState } from "react";
import type { BusinessPartner } from "@/entities/farm/types";
import {
  DetailActionButton,
  DetailCard,
  DetailEmpty,
  DetailField,
  DetailFields,
  DetailHeader,
} from "@/shared/ui/DetailCard";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { InlineError } from "@/shared/ui/InlineError";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type { BusinessPartnerForm } from "../../model/types";
import { TextField } from "../common/FormFields";
import { PartnerStatus, partnerTypeLabel } from "./BusinessPartnerList";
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
  // Phones: each part has its own button next to its name.
  const phone = useMobileLayout() === true;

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
          mode === "read" ? (
            <PartnerStatus active={partner.active} />
          ) : (
            <StatusBadge tone="blue">
              {mode === "basic" ? "기본 정보 수정 중" : "인쇄 설정 수정 중"}
            </StatusBadge>
          )
        }
        primaryAction={
          mode === "read" ? (
            phone ? null : (
              <DetailActionButton onClick={() => onModeChange("basic")}>
                기본 정보 수정
              </DetailActionButton>
            )
          ) : (
            <DetailActionButton onClick={() => onModeChange("read")}>
              취소
            </DetailActionButton>
          )
        }
        actions={
          mode === "read" && !phone ? (
            <DetailActionButton onClick={() => onModeChange("print")}>
              인쇄 설정 수정
            </DetailActionButton>
          ) : null
        }
      />

      <div className="space-y-3 px-(--pane-x) py-2 lg:py-2.5">
        {errorMessage ? (
          <InlineError>{errorMessage}</InlineError>
        ) : saved ? (
          <p role="status" className="text-sm text-primary-strong">
            거래처 정보 저장 완료
          </p>
        ) : null}

        {mode === "basic" ? (
          <form className="space-y-3" onSubmit={submit}>
            <label className="block text-sm font-semibold text-foreground-subtle">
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
              <Button type="submit" disabled={saving}>
                {saving ? "저장 중" : "정보 저장"}
              </Button>
            </div>
          </form>
        ) : mode === "print" ? (
          children
        ) : (
          <section>
            <div className="flex items-center justify-between gap-3">
              <SectionTitle>기본 정보</SectionTitle>
              {phone ? (
                <PhoneEditButton
                  label="기본 정보 수정"
                  onClick={() => onModeChange("basic")}
                />
              ) : null}
            </div>
            <DetailFields inset={false} className="mt-2">
              <DetailField label="별칭" value={partner.alias} span="full" />
              <DetailField label="대표자" value={partner.ownerName} />
              <DetailField label="전화번호" value={partner.phone} />
              <DetailField label="주소" value={partner.address} span="full" />
              <DetailField label="메모" value={partner.memo} span="full" />
            </DetailFields>
            {children ? (
              <div className="-mx-(--pane-x) mt-3 border-t border-border-strong px-(--pane-x) pt-2.5">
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
  "mt-1 h-10 w-full rounded-sm border border-input bg-white px-3 text-sm";

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-sm font-semibold max-lg:text-base">{children}</h3>;
}

export function PhoneEditButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="h-9 shrink-0 rounded-sm border border-input bg-white px-3 text-sm text-foreground-subtle"
      onClick={onClick}
    >
      수정
    </button>
  );
}
