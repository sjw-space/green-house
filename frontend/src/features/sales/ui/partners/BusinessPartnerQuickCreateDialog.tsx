"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { BusinessPartner } from "@/entities/farm/types";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { createBusinessPartner } from "../../api/salesApi";
import {
  createEmptyBusinessPartnerForm,
  toCreateBusinessPartnerPayload,
} from "../../lib/salesForm";
import { salesQueryKeys } from "../../model/salesQueryKeys";
import type { BusinessPartnerForm } from "../../model/types";
import { SelectField, TextField } from "../common/FormFields";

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
    <Dialog
      open
      saving={create.isPending}
      onOpenChange={(open) => {
        if (!open && !create.isPending) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-w-md rounded-md"
        phoneSheet={{ title }}
        showCloseButton={false}
      >
        <DialogTitle className="px-5 pt-5 text-xl font-semibold max-lg:hidden">
          {title}
        </DialogTitle>
        <form
          className="space-y-3 p-5 max-lg:min-h-0 max-lg:overflow-y-auto max-lg:px-4 max-lg:pt-2 max-lg:pb-0 max-lg:[&_input]:h-11 max-lg:[&_input]:text-base max-lg:[&_select]:h-11 max-lg:[&_select]:text-base"
          onSubmit={submit}
        >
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
            <SelectField
              label="거래처 유형"
              required
              disabled={create.isPending}
              value={form.partnerType}
              onChange={(value) =>
                setForm((current) => ({
                  ...current,
                  partnerType: value as BusinessPartnerForm["partnerType"],
                }))
              }
            >
              <option value="WHOLESALE">도매</option>
              <option value="RETAIL">소매</option>
            </SelectField>
          )}
          <p className="text-sm break-keep text-muted-foreground">
            전화번호와 주소는 나중에 거래처 관리에서 입력할 수 있습니다.
          </p>
          {create.isError ? (
            <InlineError>{create.error.message}</InlineError>
          ) : null}
          <DialogActions className="flex justify-end gap-2 pt-1">
            <Button
              variant="outline"
              className="h-10 max-lg:hidden"
              type="button"
              disabled={create.isPending}
              onClick={onClose}
            >
              취소
            </Button>
            <Button
              className="h-10"
              type="submit"
              disabled={create.isPending || !form.name.trim()}
            >
              {create.isPending ? "등록 중" : "등록하고 이 전표에 선택"}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
