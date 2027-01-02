"use client";

import {
  useEffect,
  useId,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type {
  BusinessPartner,
  PartnerSettlementSettings,
} from "@/entities/farm/types";
import {
  getPartnerSettlementSettings,
  updatePartnerSettlementSettings,
} from "../../api/salesApi";
import { DetailField, DetailFields } from "@/shared/ui/DetailCard";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { CardFields, CardHint, CardRow } from "@/shared/ui/CardFields";
import { FormField } from "@/shared/ui/FormField";
import { Button } from "@/shared/ui/primitives/button";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { Input } from "@/shared/ui/primitives/input";

export function PartnerPrintSettingsSection({
  partner,
  embedded = false,
  mode = "read",
  action,
  onSaved,
  onCancel,
}: {
  partner: BusinessPartner | null;
  embedded?: boolean;
  mode?: "read" | "edit";
  /** A button next to the name of the section. */
  action?: ReactNode;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const [settings, setSettings] = useState<PartnerSettlementSettings | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!partner) return;

    let active = true;
    void (async () => {
      setLoading(true);
      setMessage(null);
      try {
        const result = await getPartnerSettlementSettings(partner.id);
        if (!active) return;
        setSettings(result);
      } catch (error) {
        if (!active) return;
        setMessage(
          error instanceof Error
            ? error.message
            : "설정을 불러오지 못했습니다.",
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [partner]);

  if (!partner) {
    if (embedded) return null;

    return (
      <section className="rounded-md border border-[#d7ddd4] bg-white p-8 text-center text-sm text-muted-foreground">
        인쇄 설정을 확인할 거래처를 선택하세요.
      </section>
    );
  }

  const contentClass = embedded ? "" : "p-4";
  const rootClass = embedded
    ? "space-y-0"
    : "rounded-md border border-[#d7ddd4] bg-white shadow-sm";

  return (
    <section className={rootClass}>
      <div
        className={`flex items-center justify-between gap-3 ${contentClass}`}
      >
        <div>
          {embedded ? (
            <h3 className="text-sm font-semibold max-lg:text-base">
              인쇄 설정
            </h3>
          ) : (
            <>
              <p className="text-xs font-semibold text-[#3d6f91]">인쇄 설정</p>
              <h3 className="mt-0.5 text-base font-bold">{partner.name}</h3>
            </>
          )}
        </div>
        {action}
      </div>

      {loading || !settings ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          불러오는 중
        </p>
      ) : (
        <PrintReadView
          settings={settings}
          auctionHouse={partner.partnerType === "AUCTION_HOUSE"}
        />
      )}

      {message ? (
        <p
          className={`${embedded ? "mt-3" : "mx-4 mb-4"} text-sm text-foreground-subtle`}
        >
          {message}
        </p>
      ) : null}

      {mode === "edit" ? (
        <PrintSettingsDialog
          key={settings ? "ready" : "loading"}
          partner={partner}
          settings={settings}
          loadError={loading ? null : message}
          onSaved={(saved) => {
            setSettings(saved);
            setMessage("인쇄 설정 저장 완료");
            onSaved?.();
          }}
          onClose={() => onCancel?.()}
        />
      ) : null}
    </section>
  );
}

/** What a slip is printed with. Only an auction house has something to choose. */
function PrintSettingsDialog({
  partner,
  settings,
  loadError,
  onSaved,
  onClose,
}: {
  partner: BusinessPartner;
  /** Null while it loads, or when it could not. */
  settings: PartnerSettlementSettings | null;
  loadError: string | null;
  onSaved: (saved: PartnerSettlementSettings) => void;
  onClose: () => void;
}) {
  const formId = useId();
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const auctionHouse = partner.partnerType === "AUCTION_HOUSE";

  function update<K extends keyof PartnerSettlementSettings>(
    key: K,
    value: PartnerSettlementSettings[K],
  ) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;

    setSaving(true);
    setError(null);
    try {
      // TODO: 수납 비활성화 — 전표 등록 마무리 후 연결 예정. 정산 값은 기존 값 그대로 저장한다.
      onSaved(
        await updatePartnerSettlementSettings(partner.id, {
          settlementUnit: draft.settlementUnit,
          paymentDelayDays: draft.paymentDelayDays,
          paymentDayMode: draft.paymentDayMode,
          autoMatchEnabled: draft.autoMatchEnabled,
          autoSettleEnabled: draft.autoSettleEnabled,
          amountTolerance: draft.amountTolerance,
          depositorAliases: draft.depositorAliases,
          allowPrepayment: draft.allowPrepayment,
          creditAutoApplyEnabled: draft.creditAutoApplyEnabled,
          ruleJson: draft.ruleJson,
          memo: draft.memo,
          printTemplate: draft.printTemplate,
          shipperCode: draft.shipperCode,
          shipperName: draft.shipperName,
        }),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "설정을 저장하지 못했습니다.",
      );
      setSaving(false);
    }
  }

  return (
    <DialogFrame
      title="인쇄 설정 수정"
      context={partner.name}
      width="max-w-xl"
      phoneBack={partner.name}
      form
      saving={saving}
      error={error ?? loadError}
      actions={
        draft && auctionHouse ? (
          <Button type="submit" form={formId} disabled={saving}>
            {saving ? "저장 중" : "저장"}
          </Button>
        ) : undefined
      }
      onClose={onClose}
    >
      {!draft ? (
        loadError ? null : (
          <p className="text-sm text-label">불러오는 중</p>
        )
      ) : !auctionHouse ? (
        <p className="text-sm">일반 판매 전표는 기본 A5 양식을 사용합니다.</p>
      ) : (
        <form id={formId} onSubmit={save}>
          <div>
            <CardFields>
              <CardRow>
                <FormField label="기본 양식">
                  <NativeSelect
                    value={draft.printTemplate}
                    onChange={(event) =>
                      update(
                        "printTemplate",
                        event.target
                          .value as PartnerSettlementSettings["printTemplate"],
                      )
                    }
                  >
                    <option value="STANDARD_A5">기본 A5</option>
                    <option value="YANGJAE_AUCTION_SHIPMENT">
                      양재 경매장 출하 양식
                    </option>
                  </NativeSelect>
                </FormField>
              </CardRow>
              <CardRow columns={2}>
                <FormField label="출하자 코드">
                  <Input
                    maxLength={50}
                    value={draft.shipperCode ?? ""}
                    onChange={(event) =>
                      update("shipperCode", event.target.value || null)
                    }
                  />
                </FormField>
                <FormField label="출하자 성명">
                  <Input
                    maxLength={100}
                    value={draft.shipperName ?? ""}
                    onChange={(event) =>
                      update("shipperName", event.target.value || null)
                    }
                  />
                </FormField>
              </CardRow>
            </CardFields>
            <CardHint>
              인쇄 창에 미리 채워지는 값입니다. 인쇄할 때 고칠 수 있습니다.
            </CardHint>
          </div>
        </form>
      )}
    </DialogFrame>
  );
}

function PrintReadView({
  settings,
  auctionHouse,
}: {
  settings: PartnerSettlementSettings;
  auctionHouse: boolean;
}) {
  return (
    <DetailFields inset={false} className="mt-2">
      <DetailField
        label="전표 기본 양식"
        value={
          auctionHouse ? printTemplateLabel(settings.printTemplate) : "기본 A5"
        }
      />
      {auctionHouse ? (
        <DetailField
          label="출하자 기본값"
          value={[settings.shipperCode, settings.shipperName]
            .filter(Boolean)
            .join(" · ")}
          hideWhenEmpty={false}
        />
      ) : null}
    </DetailFields>
  );
}

function printTemplateLabel(
  template: PartnerSettlementSettings["printTemplate"],
) {
  if (template === "YANGJAE_AUCTION_SHIPMENT") {
    return "양재 경매장 출하 양식";
  }
  return "기본 A5";
}
