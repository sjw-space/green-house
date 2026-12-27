import type { SubmitEvent } from "react";
import { X } from "lucide-react";
import type { BusinessPartnerForm } from "../../model/types";
import { TextField } from "../common/FormFields";
import { PartnerAliasField } from "./PartnerAliasField";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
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
  return (
    <Dialog
      open={true}
      saving={saving}
      confirmDiscard
      onDiscard={onDiscard}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="z-[1001] flex max-h-[calc(100dvh-2rem)] max-w-xl flex-col rounded-md bg-white shadow-xl"
        overlayClassName="z-[1000] bg-black/35"
        phoneScreen={{ title: "거래처 등록", back: "거래처 목록" }}
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">거래처 등록</DialogTitle>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle p-5 max-lg:hidden">
          <div>
            <p className="text-sm font-semibold text-[#3d6f91]">거래처</p>
            <h2 className="mt-1 text-xl font-semibold">거래처 등록</h2>
          </div>
          <button
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#d9dfda] text-[#435047] hover:bg-muted"
            type="button"
            onClick={onClose}
            aria-label="닫기"
          >
            <X className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        <form
          className="min-h-0 space-y-3 overflow-y-auto p-5 max-lg:flex max-lg:flex-1 max-lg:flex-col max-lg:px-4 max-lg:pt-3 max-lg:pb-0"
          onSubmit={onSubmit}
        >
          <label className="block text-sm font-semibold text-[#415047]">
            거래처 유형
            <select
              className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
              value={form.partnerType}
              onChange={(event) =>
                onChange(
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
            onChange={(value) => onChange("name", value)}
          />
          <PartnerAliasField
            value={form.alias}
            onChange={(value) => onChange("alias", value)}
          />
          <div className="grid grid-cols-2 gap-3">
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
          </div>
          <TextField
            label="주소"
            value={form.address}
            onChange={(value) => onChange("address", value)}
          />
          <TextField
            label="메모"
            value={form.memo}
            onChange={(value) => onChange("memo", value)}
          />
          <DialogActions>
            <Button className="h-10 w-full" disabled={saving} type="submit">
              {saving ? "저장 중" : "거래처 저장"}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
