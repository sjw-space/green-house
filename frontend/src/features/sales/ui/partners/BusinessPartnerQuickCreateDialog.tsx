"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { BusinessPartner } from "@/entities/farm/types";
import { DialogFrame, DialogNotice } from "@/shared/ui/DialogFrame";
import {
  CardCell,
  CardFields,
  CardRow,
  SegmentedRadio,
} from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { createBusinessPartner } from "../../api/salesApi";
import {
  createEmptyBusinessPartnerForm,
  toCreateBusinessPartnerPayload,
} from "../../lib/salesForm";
import { salesQueryKeys } from "../../model/salesQueryKeys";
import type { BusinessPartnerForm } from "../../model/types";
import { TextField } from "../common/FormFields";

/** Registers a partner without leaving the slip. The rest is filled in at 거래처 관리. */
export function BusinessPartnerQuickCreateDialog({
  name,
  auctionHouse,
  onCreated,
  onClose,
}: {
  name: string;
  auctionHouse: boolean;
  onCreated: (partner: BusinessPartner) => void;
  onClose: () => void;
}) {
  const formId = useId();
  const client = useQueryClient();
  const [form, setForm] = useState<BusinessPartnerForm>(() => ({
    ...createEmptyBusinessPartnerForm(),
    name,
    ...(auctionHouse ? { partnerType: "AUCTION_HOUSE" as const } : {}),
  }));
  const create = useMutation({
    mutationFn: createBusinessPartner,
    onSuccess: (partner) => {
      void client.invalidateQueries({ queryKey: salesQueryKeys.partners.all });
      onCreated(partner);
    },
  });
  const title = auctionHouse ? "새 경매장 등록" : "새 거래처 등록";

  function submit(event: FormEvent) {
    event.preventDefault();
    // React passes the event on to the slip form around this window, which would save the slip.
    event.stopPropagation();
    if (form.name.trim() && !create.isPending)
      create.mutate(toCreateBusinessPartnerPayload(form));
  }

  return (
    <DialogFrame
      title={title}
      width="max-w-md"
      form
      saving={create.isPending}
      error={create.error?.message}
      actions={
        <Button
          form={formId}
          type="submit"
          disabled={create.isPending || !form.name.trim()}
        >
          {create.isPending ? "등록 중" : "등록하고 이 전표에 선택"}
        </Button>
      }
      onClose={onClose}
    >
      <form id={formId} onSubmit={submit}>
        <CardFields
          className={auctionHouse ? "[--card-label:98px]" : undefined}
        >
          <CardRow>
            <TextField
              label={auctionHouse ? "경매장 이름" : "거래처명"}
              required
              maxLength={150}
              disabled={create.isPending}
              value={form.name}
              onChange={(value) =>
                setForm((current) => ({ ...current, name: value }))
              }
            />
            {auctionHouse ? null : (
              <CardCell label="유형">
                <SegmentedRadio
                  label="거래처 유형"
                  value={form.partnerType}
                  options={[
                    { value: "WHOLESALE", label: "도매" },
                    { value: "RETAIL", label: "소매" },
                  ]}
                  onChange={(partnerType) =>
                    setForm((current) => ({ ...current, partnerType }))
                  }
                />
              </CardCell>
            )}
          </CardRow>
        </CardFields>
        <DialogNotice>
          전화번호와 주소는 나중에 거래처 관리에서 입력할 수 있습니다.
        </DialogNotice>
      </form>
    </DialogFrame>
  );
}
