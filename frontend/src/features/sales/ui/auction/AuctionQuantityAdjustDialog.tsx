import { useId, type FormEvent } from "react";
import type { AuctionLot } from "@/entities/farm/types";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";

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
  const formId = useId();

  async function submitAdjustment(event: FormEvent<HTMLFormElement>) {
    await onSubmit(event);
    onClose();
  }

  return (
    <DialogFrame
      title="수량 보정"
      context={`#${lot.id} · ${lot.varietyName}`}
      description="낙찰, 대기, 반환 수량을 보정합니다."
      width="max-w-md"
      form
      saving={loading}
      facts={[
        { label: "출하", value: `${lot.shippedQuantity.toLocaleString()}분` },
        { label: "매출", value: `${lot.totalAmount.toLocaleString()}원` },
      ]}
      note="낙찰 + 대기 + 반환 = 출하 수량"
      actions={
        <Button form={formId} type="submit" disabled={loading}>
          {loading ? "저장 중" : "수량 보정 저장"}
        </Button>
      }
      onClose={onClose}
    >
      <form id={formId} onSubmit={submitAdjustment}>
        <CardFields>
          <CardRow>
            <QuantityField
              name="soldQuantity"
              label="낙찰"
              value={lot.soldQuantity}
            />
            <QuantityField
              name="waitingQuantity"
              label="대기"
              value={lot.waitingQuantity}
            />
            <QuantityField
              name="returnedQuantity"
              label="반환"
              value={lot.returnedQuantity}
            />
          </CardRow>
        </CardFields>
        <CardFields>
          <CardRow>
            <FormField label="보정 사유" required>
              <Input name="memo" required />
            </FormField>
            <FormField label="작업자">
              <Input name="worker" />
            </FormField>
          </CardRow>
        </CardFields>
      </form>
    </DialogFrame>
  );
}

function QuantityField({
  name,
  label,
  value,
}: {
  name: string;
  label: string;
  value: number;
}) {
  return (
    <FormField label={label}>
      <Input name={name} type="number" min={0} defaultValue={value} />
    </FormField>
  );
}
