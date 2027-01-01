"use client";
import { useId, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Minus, Plus } from "lucide-react";
import type { FarmPlacementSelection } from "@/entities/farm/model/placement";
import { FarmPlacementField } from "@/entities/farm/ui/FarmPlacementPicker";
import {
  PlacementTypeField,
  PotSizeField,
} from "@/entities/farm/ui/PottingExecutionForm";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import {
  getAuctionReturnHouses,
  getAuctionReturnVarieties,
} from "../api/salesApi";
import { buildAuctionArrivalInput } from "../lib/auctionArrivalPayload";
import type { DirectReturnArrivalPayload } from "../api/directChangeTypes";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { FormField } from "@/shared/ui/FormField";
import { Button } from "@/shared/ui/primitives/button";
import {
  DialogFrameLayout,
  type DialogFrameLayoutProps,
} from "@/shared/ui/DialogFrame";
import {
  CardCell,
  CardFields,
  CardHint,
  CardRow,
  CardMainInput,
  SegmentedRadio,
  cardClassName,
} from "@/shared/ui/CardFields";
import { useMarkEntered } from "@/shared/ui/primitives/dialog";
import { cn } from "@/shared/lib/cn";
import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";

/**
 * The inside of the window it is in: a `DialogWindow` gives it the frame's title line and tabs, and
 * `look="cards"`.
 */
export function SalesReturnArrivalForm({
  frame,
  pendingQuantity,
  saving,
  blocked,
  onSubmit,
}: {
  frame: DialogFrameLayoutProps;
  pendingQuantity: number;
  saving: boolean;
  blocked: boolean;
  onSubmit: (payload: DirectReturnArrivalPayload) => Promise<void>;
}) {
  const formId = useId();
  const { businessDate } = useRuntimeContext();
  const [date, setDate] = useState(businessDate);
  const [quantity, setQuantity] = useState(String(pendingQuantity));
  const [recordOnly, setRecordOnly] = useState(false);
  const [varietyId, setVarietyId] = useState("");
  const [potSize, setPotSize] = useState("");
  const [ageYear, setAgeYear] = useState("");
  const [status, setStatus] = useState("정상");
  const [placementType, setPlacementType] = useState("");
  const [trayCount, setTrayCount] = useState("");
  const [placement, setPlacement] = useState<FarmPlacementSelection | null>(
    null,
  );
  const [worker, setWorker] = useState("");
  const [memo, setMemo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const houses = useQuery({
    queryKey: salesQueryKeys.returns.houses,
    queryFn: ({ signal }) => getAuctionReturnHouses(signal),
    enabled: !recordOnly,
  });
  const varieties = useQuery({
    queryKey: salesQueryKeys.returns.varieties,
    queryFn: ({ signal }) => getAuctionReturnVarieties(signal),
    enabled: !recordOnly,
  });
  const loading = !recordOnly && (houses.isPending || varieties.isPending);
  const disabled =
    blocked ||
    saving ||
    (!recordOnly &&
      (houses.isPending ||
        varieties.isPending ||
        houses.isError ||
        varieties.isError));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    setError(null);
    try {
      const input = buildAuctionArrivalInput({
        arrivalDate: date,
        varietyId,
        quantity,
        potSize,
        ageYear,
        status,
        placementType,
        trayCount,
        placement,
        memo,
        worker,
        recordOnly,
      });
      if (input.operation !== "ARRIVAL") return;
      await onSubmit({
        ...input.payload,
        quantity: Number(quantity),
        recordOnly,
      });
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "저장하지 못했습니다.",
      );
    }
  }
  const loadError = !recordOnly && (houses.error ?? varieties.error);
  return (
    <DialogFrameLayout
      {...frame}
      saving={saving}
      error={
        error ??
        (loadError ? (
          <>
            품종·배치를 조회하지 못했습니다.{" "}
            <button
              type="button"
              className="font-bold underline"
              onClick={() => {
                void houses.refetch();
                void varieties.refetch();
              }}
            >
              다시 조회
            </button>
          </>
        ) : null)
      }
      actions={
        <Button form={formId} type="submit" disabled={disabled}>
          {saving ? "저장 중…" : "실제 도착 저장"}
        </Button>
      }
    >
      <form id={formId} onSubmit={(event) => void submit(event)}>
        <fieldset
          disabled={saving || blocked}
          className="min-w-0 space-y-3 disabled:opacity-60 max-lg:space-y-2.5 disabled:[&_fieldset]:opacity-100"
        >
          <div
            className={cn(
              cardClassName,
              "flex max-lg:flex-col max-lg:gap-2.5 max-lg:bg-transparent max-lg:shadow-none",
            )}
          >
            <ArrivalQuantity
              pendingQuantity={pendingQuantity}
              value={quantity}
              onChange={setQuantity}
            />
            <span
              aria-hidden="true"
              className="my-3 w-px shrink-0 bg-track max-lg:hidden"
            />
            <CardFields className="flex-1 lg:self-center lg:bg-transparent lg:shadow-none">
              <CardRow>
                <FormField label="실제 도착일">
                  <Input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </FormField>
              </CardRow>
              <CardRow>
                <FormField label="담당자">
                  <Input
                    maxLength={100}
                    value={worker}
                    onChange={(e) => setWorker(e.target.value)}
                  />
                </FormField>
              </CardRow>
            </CardFields>
          </div>
          <div>
            <SegmentedRadio
              wide
              label="재고 반영 방법"
              value={recordOnly ? "RECORD_ONLY" : "NEW_GROUP"}
              options={[
                { value: "NEW_GROUP", label: "새 난 묶음 생성" },
                {
                  value: "RECORD_ONLY",
                  label: (
                    <span>
                      이미 재고에 반영됨
                      <span className="max-lg:hidden"> · </span>
                      <br className="lg:hidden" />
                      기록만 등록
                    </span>
                  ),
                },
              ]}
              onChange={(value) => setRecordOnly(value === "RECORD_ONLY")}
            />
            <CardHint role={loading ? "status" : undefined}>
              {recordOnly
                ? "도착 이력만 남기며 농장 재고를 변경하지 않습니다."
                : loading
                  ? "품종과 농장 배치를 불러오는 중입니다."
                  : "선택한 구역에 새 난 묶음을 생성합니다."}
            </CardHint>
          </div>
          {recordOnly ? null : (
            <fieldset
              disabled={disabled}
              className="min-w-0 disabled:opacity-60"
            >
              <CardFields>
                <CardRow columns={2}>
                  <FormField label="품종">
                    <NativeSelect
                      required
                      value={varietyId}
                      onChange={(e) => setVarietyId(e.target.value)}
                    >
                      <option value="">확인한 품종 선택</option>
                      {varieties.data?.varieties.map((variety) => (
                        <option key={variety.id} value={variety.id}>
                          {variety.genus} · {variety.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>
                  <CardCell label="상태">
                    <SegmentedRadio
                      className="-ml-1.5"
                      label="상태"
                      value={status}
                      options={[
                        { value: "정상", label: "정상", mark: "bg-primary" },
                        { value: "주의", label: "주의", mark: "bg-warning" },
                        {
                          value: "이상",
                          label: "이상",
                          mark: "bg-destructive",
                        },
                      ]}
                      onChange={setStatus}
                    />
                  </CardCell>
                </CardRow>
                <CardRow columns={2}>
                  <PotSizeField value={potSize} onChange={setPotSize} />
                  <FormField label="년생">
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      value={ageYear}
                      onChange={(e) => setAgeYear(e.target.value)}
                    />
                  </FormField>
                </CardRow>
                <CardRow columns={2}>
                  <PlacementTypeField
                    value={placementType}
                    onChange={setPlacementType}
                  />
                  <FormField label="트레이 수">
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      placeholder="없음"
                      value={trayCount}
                      onChange={(e) => setTrayCount(e.target.value)}
                    />
                  </FormField>
                </CardRow>
                <CardRow>
                  <FarmPlacementField
                    houses={houses.data ?? []}
                    value={placement}
                    onChange={setPlacement}
                    dialogTitle="반환품 배치 칸 선택"
                  />
                </CardRow>
                <CardRow>
                  <FormField label="메모">
                    <Input
                      value={memo}
                      onChange={(e) => setMemo(e.target.value)}
                    />
                  </FormField>
                </CardRow>
              </CardFields>
            </fieldset>
          )}
        </fieldset>
      </form>
    </DialogFrameLayout>
  );
}

/** How many of the waiting pots arrived, with what that leaves. */
function ArrivalQuantity({
  pendingQuantity,
  value,
  onChange,
}: {
  pendingQuantity: number;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const markEntered = useMarkEntered();
  const quantity = Number(value) || 0;
  const pending = `대기 ${pendingQuantity.toLocaleString()}분`;
  function step(by: number) {
    markEntered();
    onChange(String(Math.min(pendingQuantity, Math.max(1, quantity + by))));
  }
  return (
    <div
      className={cn(
        cardClassName,
        "flex flex-1 items-center gap-1.5 py-[9px] pr-3 pl-[15px] lg:bg-transparent lg:shadow-none",
      )}
    >
      <div className="min-w-0 flex-1">
        <label
          htmlFor={id}
          className="block text-[13px] leading-5 font-medium text-[#4a564e] max-lg:text-sm"
        >
          도착 수량
        </label>
        <span className="flex items-baseline gap-[3px]">
          <CardMainInput
            id={id}
            aria-describedby={`${id}-left`}
            className="h-10 text-[32px]!"
            max={pendingQuantity}
            min={1}
            placeholder="0"
            required
            step={1}
            // As wide as its digits, so that the unit stays beside them.
            style={{ width: `${Math.max(1, value.length) * 0.64}em` }}
            type="number"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          <span className="text-lg font-semibold text-[#4a564e]">분</span>
        </span>
        <p
          id={`${id}-left`}
          className={cn(
            "text-[13px] leading-5 font-medium break-keep",
            quantity > pendingQuantity
              ? "text-destructive"
              : quantity === pendingQuantity
                ? "text-primary-strong"
                : "text-label",
          )}
        >
          {quantity > pendingQuantity
            ? `${pending}보다 많습니다`
            : quantity === pendingQuantity
              ? `${pending}이 모두 도착`
              : quantity > 0
                ? `${pending} 중 · ${(pendingQuantity - quantity).toLocaleString()}분은 계속 대기`
                : pending}
        </p>
      </div>
      <span className="flex shrink-0 divide-x divide-input overflow-hidden rounded-sm border border-input">
        {[
          { by: -1, label: "1분 줄이기", icon: Minus },
          { by: 1, label: "1분 늘리기", icon: Plus },
        ].map((button) => (
          <button
            key={button.by}
            type="button"
            aria-label={button.label}
            className="flex h-8 w-9 items-center justify-center bg-white text-foreground outline-none hover:bg-panel focus-visible:bg-[#eaf5ec] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50 max-lg:h-11 max-lg:w-12"
            onClick={() => step(button.by)}
          >
            <button.icon className="size-4" aria-hidden="true" />
          </button>
        ))}
      </span>
    </div>
  );
}
