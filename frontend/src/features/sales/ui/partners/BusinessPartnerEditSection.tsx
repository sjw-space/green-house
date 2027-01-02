import type { SubmitEvent, ReactNode } from "react";
import { useId, useState } from "react";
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
import { DialogFrame } from "@/shared/ui/DialogFrame";
import type { BusinessPartnerForm } from "../../model/types";
import { PartnerStatus, partnerTypeLabel } from "./BusinessPartnerList";
import { BusinessPartnerFields } from "./BusinessPartnerFields";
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
  const formId = useId();
  const [saved, setSaved] = useState(false);
  // Phones: each part has its own button next to its name.
  const phone = useMobileLayout() === true;

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    const result = await onSubmit(event);
    setSaved(result);
    if (result) onModeChange("read");
  }

  function edit(next: BusinessPartnerDetailMode) {
    setSaved(false);
    onModeChange(next);
  }

  if (!partner) {
    return <DetailEmpty>상세 정보를 확인할 거래처를 선택하세요.</DetailEmpty>;
  }

  return (
    <DetailCard>
      <DetailHeader
        meta={[`거래처 #${partner.id}`, partnerTypeLabel(partner.partnerType)]}
        title={partner.name}
        status={<PartnerStatus active={partner.active} />}
        primaryAction={
          phone ? null : (
            <DetailActionButton onClick={() => edit("basic")}>
              기본 정보 수정
            </DetailActionButton>
          )
        }
        actions={
          phone ? null : (
            <DetailActionButton onClick={() => edit("print")}>
              인쇄 설정 수정
            </DetailActionButton>
          )
        }
      />

      <div className="space-y-3 px-(--pane-x) py-2 lg:py-2.5">
        {saved ? (
          <p role="status" className="text-sm text-primary-strong">
            거래처 정보 저장 완료
          </p>
        ) : null}

        <section>
          <div className="flex items-center justify-between gap-3">
            <SectionTitle>기본 정보</SectionTitle>
            {phone ? (
              <PhoneEditButton
                label="기본 정보 수정"
                onClick={() => edit("basic")}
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
      </div>

      {mode === "basic" ? (
        <DialogFrame
          title="거래처 수정"
          context={partner.name}
          width="max-w-2xl"
          phoneBack={partner.name}
          form
          saving={saving}
          error={errorMessage}
          actions={
            <Button type="submit" form={formId} disabled={saving}>
              {saving ? "저장 중" : "저장"}
            </Button>
          }
          onClose={() => onModeChange("read")}
        >
          <form id={formId} onSubmit={submit}>
            <BusinessPartnerFields form={form} onChange={onChange} />
          </form>
        </DialogFrame>
      ) : null}
    </DetailCard>
  );
}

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
