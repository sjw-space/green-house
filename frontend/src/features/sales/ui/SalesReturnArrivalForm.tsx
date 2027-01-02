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
  SegmentedRadio,
  cardClassName,
} from "@/shared/ui/CardFields";
import { useMarkEntered } from "@/shared/ui/primitives/dialog";
import { cn } from "@/shared/lib/cn";
import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";

/** The inside of the window it is in: a `DialogWindow` gives it the frame's title line and tabs. */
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
              className="font-semibold underline"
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
          className="min-w-0 disabled:opacity-60 disabled:[&_fieldset]:opacity-100"
        >
          <div className={cn(cardClassName, "flex max-lg:flex-col")}>
            <ArrivalQuantity
              pendingQuantity={pendingQuantity}
              value={quantity}
              onChange={setQuantity}
            />
            <CardFields className="rounded-none border-0 border-border-subtle max-lg:border-t lg:flex-1 lg:border-l">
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
                      label="상태"
                      value={status}
                      options={[
                        { value: "정상", label: "정상" },
                        { value: "주의", label: "주의" },
                        { value: "이상", label: "이상" },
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
  const stepClassName =
    "flex w-8 items-center justify-center text-foreground-subtle outline-none hover:bg-panel focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset max-lg:w-12";
  return (
    <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 max-lg:gap-y-1.5">
      <label
        htmlFor={id}
        className="text-meta text-muted-foreground max-lg:flex-1 max-lg:text-[0.9375rem] lg:w-full"
      >
        도착 수량
      </label>
      <span className="flex items-center gap-1.5 text-sm max-lg:order-last max-lg:w-full max-lg:text-base">
        <span className="flex h-8 divide-x divide-input overflow-hidden rounded-sm border border-input focus-within:border-primary max-lg:h-11">
          <button
            type="button"
            aria-label="1분 줄이기"
            className={stepClassName}
            onClick={() => step(-1)}
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <input
            id={id}
            aria-describedby={`${id}-left`}
            className="w-16 [appearance:textfield] bg-white px-1 text-center text-base font-semibold tabular-nums outline-none max-lg:w-22 max-lg:text-xl! [&::-webkit-inner-spin-button]:appearance-none"
            max={pendingQuantity}
            min={1}
            placeholder="0"
            required
            step={1}
            type="number"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          <button
            type="button"
            aria-label="1분 늘리기"
            className={stepClassName}
            onClick={() => step(1)}
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </span>
        분
      </span>
      <p
        id={`${id}-left`}
        className={cn(
          "min-w-0 text-meta break-keep text-muted-foreground",
          quantity > pendingQuantity && "text-destructive",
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
  );
}
