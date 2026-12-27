import type { FormEvent } from "react";
import type { AuctionLot } from "@/entities/farm/types";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { Button } from "@/shared/ui/primitives/button";

export function AuctionQuantityAdjustDialog({
  lot,
  loading,
  onClose,
  onSubmit,
}: {
  lot: AuctionLot;
  loading: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  async function submitAdjustment(event: FormEvent<HTMLFormElement>) {
    await onSubmit(event);
    onClose();
  }

  return (
    <Dialog
      open
      saving={loading}
      confirmDiscard
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] max-w-xl flex-col rounded-md"
        phoneSheet={{ title: "수량 보정" }}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle p-5 max-lg:border-0 max-lg:px-4 max-lg:py-0">
          <div>
            <p className="text-sm font-semibold text-[#3d6f91]">
              출하 품목 #{lot.id}
            </p>
            <DialogTitle className="mt-1 text-xl font-semibold max-lg:hidden">
              수량 보정
            </DialogTitle>
            <DialogDescription className="sr-only">
              낙찰, 대기, 반환 수량을 보정합니다.
            </DialogDescription>
          </div>
        </div>

        <form
          className="space-y-3 p-5 max-lg:min-h-0 max-lg:overflow-y-auto max-lg:px-4 max-lg:pt-2 max-lg:pb-0"
          onSubmit={submitAdjustment}
        >
          <p className="text-xs text-muted-foreground">
            낙찰 + 대기 + 반환 = 출하 수량
          </p>
          <div className="grid grid-cols-3 gap-2">
            <NumberInput
              name="soldQuantity"
              label="낙찰"
              value={lot.soldQuantity}
            />
            <NumberInput
              name="waitingQuantity"
              label="대기"
              value={lot.waitingQuantity}
            />
            <NumberInput
              name="returnedQuantity"
              label="반환"
              value={lot.returnedQuantity}
            />
          </div>
          <label className="block text-xs font-semibold">
            작업자
            <input
              name="worker"
              className="mt-1 h-8 w-full rounded border border-border px-2 text-sm max-lg:h-11"
            />
          </label>
          <label className="block text-xs font-semibold">
            보정 사유
            <textarea
              name="memo"
              required
              className="mt-1 min-h-16 w-full rounded border border-border p-2 text-sm"
            />
          </label>
          <p className="text-xs text-muted-foreground">
            매출 {lot.totalAmount.toLocaleString()}원
          </p>
          <DialogActions className="flex justify-end gap-2">
            <Button
              variant="outline"
              className="max-lg:hidden"
              type="button"
              onClick={onClose}
            >
              취소
            </Button>
            <Button className="font-bold" type="submit" disabled={loading}>
              수량 보정 저장
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NumberInput({
  name,
  label,
  value,
}: {
  name: string;
  label: string;
  value: number;
}) {
  return (
    <label className="text-xs font-semibold">
      {label}
      <input
        name={name}
        type="number"
        min={0}
        defaultValue={value}
        className="mt-1 h-8 w-full rounded border border-border px-2 text-right text-sm max-lg:h-11"
      />
    </label>
  );
}
