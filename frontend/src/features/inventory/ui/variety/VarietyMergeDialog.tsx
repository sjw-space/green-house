"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { withParticle } from "@/shared/lib/koreanParticle";
import { cn } from "@/shared/lib/cn";
import {
  DialogFrame,
  DialogNotice,
  DialogSection,
  DialogTable,
} from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import {
  CardFields,
  CardLine,
  CardRow,
  cardClassName,
} from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { getVarietyMergePreview } from "../../api/inventoryApi";
import { mergeEffects, readMergeSides } from "../../lib/varietyMerge";
import { inventoryQueryKeys } from "../../model/inventoryQueryKeys";
import type {
  Variety,
  VarietyMergePayload,
  VarietyMergeSide,
} from "../../model/types";
import { VarietySearchField } from "./VarietySearchField";

export function VarietyMergeDialog({
  variety,
  initialOtherId,
  onClose,
  onMerge,
}: {
  variety: Variety;
  /** Already known, so the search is skipped. */
  initialOtherId?: number;
  onClose: () => void;
  onMerge: (keptId: number, payload: VarietyMergePayload) => Promise<void>;
}) {
  const [otherId, setOtherId] = useState(initialOtherId ?? null);
  const [keptChoice, setKeptChoice] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [checkingGenus, setCheckingGenus] = useState(false);
  const [sameVariety, setSameVariety] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previewQuery = useQuery({
    queryKey: inventoryQueryKeys.varieties.mergePreview(
      variety.id,
      otherId ?? 0,
    ),
    queryFn: () => getVarietyMergePreview(variety.id, otherId as number),
    enabled: otherId != null && !saving,
    staleTime: 0,
  });
  const preview = otherId == null ? undefined : previewQuery.data;
  const sides = preview ? readMergeSides(preview, keptChoice) : null;
  const genusStep = checkingGenus && sides != null;
  const title = genusStep ? "정말 같은 품종인가요?" : "품종 합치기";

  function chooseAgain() {
    setCheckingGenus(false);
    setSameVariety(false);
    setError(null);
  }

  function chooseOther(id: number | null) {
    chooseAgain();
    setKeptChoice(null);
    setOtherId(id);
  }

  async function merge() {
    if (!sides || !preview) return;
    if (preview.genusDiffers && !genusStep) {
      setCheckingGenus(true);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onMerge(sides.kept.id, {
        mergedVarietyId: sides.merged.id,
        reason: reason.trim(),
        genusMismatchConfirmed: genusStep && sameVariety,
      });
      onClose();
    } catch (failure) {
      setSaving(false);
      setError(
        failure instanceof Error
          ? failure.message
          : "품종을 합치지 못했습니다.",
      );
      void previewQuery.refetch();
    }
  }

  return (
    <DialogFrame
      title={title}
      context={
        sides && preview
          ? `${withParticle(preview.varieties[0].name, "와/과")} ${preview.varieties[1].name}`
          : `${withParticle(variety.name, "와/과")} 같은 품종을 골라 하나로 합칩니다.`
      }
      width={genusStep || !sides ? "max-w-xl" : "max-w-3xl"}
      phoneBack={genusStep ? "품종 합치기" : "품종"}
      form={!genusStep}
      saving={saving}
      error={error ?? (sides ? null : previewQuery.error?.message)}
      note={
        genusStep && !sameVariety ? "체크해야 합칠 수 있습니다." : undefined
      }
      actions={
        otherId == null ? null : (
          <>
            <Button
              className={genusStep ? "lg:hidden" : "lg:order-first lg:mr-auto"}
              variant="outline"
              disabled={saving}
              onClick={() => (genusStep ? chooseAgain() : chooseOther(null))}
            >
              {genusStep ? "다시 고르기" : "다른 품종 고르기"}
            </Button>
            {sides ? (
              <Button
                className="max-w-full max-lg:min-w-0 max-lg:whitespace-normal"
                disabled={
                  saving ||
                  previewQuery.isFetching ||
                  (genusStep && !sameVariety)
                }
                onClick={() => void merge()}
              >
                {saving
                  ? "합치는 중"
                  : `${withParticle(sides.kept.name, "로/으로")} 합치기`}
              </Button>
            ) : null}
          </>
        )
      }
      closeLabel={genusStep ? "다시 고르기" : undefined}
      picking={otherId == null}
      onStepBack={genusStep ? chooseAgain : undefined}
      onClose={onClose}
    >
      {otherId == null ? (
        <VarietySearchField
          excludedId={variety.id}
          label="합칠 품종"
          onSelect={chooseOther}
        />
      ) : !sides ? (
        previewQuery.isError ? null : (
          <p
            role="status"
            className="py-6 text-center text-sm text-muted-foreground"
          >
            두 품종을 비교하는 중입니다.
          </p>
        )
      ) : genusStep ? (
        <GenusCheck
          kept={sides.kept}
          merged={sides.merged}
          checked={sameVariety}
          disabled={saving}
          onCheck={setSameVariety}
        />
      ) : (
        <fieldset disabled={saving} className="min-w-0" aria-label="남길 품종">
          <div className="grid gap-3 sm:grid-cols-2">
            {preview?.varieties.map((side) => (
              <SideCard
                key={side.id}
                side={side}
                kept={side.id === sides.kept.id}
                onKeep={() => setKeptChoice(side.id)}
              />
            ))}
          </div>
          <Effects kept={sides.kept} merged={sides.merged} />
          <CardFields>
            <CardRow>
              <FormField label="이유 (선택)">
                <Input
                  maxLength={200}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </FormField>
            </CardRow>
          </CardFields>
          <DialogNotice tone="warning">
            합친 뒤에는 버튼으로 되돌릴 수 없습니다.{" "}
            {withParticle(sides.merged.name, "은/는")} 목록에서 빠지고 기록에만
            남습니다.
            {sides.merged.orchidGroupCount
              ? " 옮겨진 난 묶음에서 전에 한 작업도 취소할 수 없게 됩니다."
              : null}
          </DialogNotice>
        </fieldset>
      )}
    </DialogFrame>
  );
}

function SideCard({
  side,
  kept,
  onKeep,
}: {
  side: VarietyMergeSide;
  kept: boolean;
  onKeep: () => void;
}) {
  return (
    <label
      className={cn(
        cardClassName,
        "flex min-w-0 flex-col gap-1 px-3 pt-2.5 pb-1.5",
        kept && "border-primary ring-1 ring-primary",
        side.keepable && "cursor-pointer",
      )}
    >
      <span className="text-meta text-muted-foreground">
        {[side.code, side.genus, side.active ? "" : "비활성"]
          .filter(Boolean)
          .join(" · ")}
      </span>
      <strong className="mb-1 text-[0.9375rem] leading-tight font-semibold break-words">
        {side.name}
      </strong>
      <SideLine
        label="난 묶음"
        value={`${side.orchidGroupCount.toLocaleString()}개 · ${side.quantity.toLocaleString()}분`}
      />
      <SideLine
        label="전표 품목"
        value={`${side.salesItemCount.toLocaleString()}건`}
      />
      <SideLine
        label="입고 기록"
        value={`${side.inboundRecordCount.toLocaleString()}건`}
      />
      <SideLine label="기본 화분" value={side.defaultPotSize || "-"} />
      <span
        className={cn(
          "mt-1 flex min-h-9 items-center gap-2 border-t border-border-subtle pt-1.5 text-sm",
          kept && "font-semibold",
        )}
      >
        <input
          type="radio"
          name="kept-variety"
          className="size-4 shrink-0 accent-primary max-lg:size-5"
          aria-label={`${side.name} 이름으로 남기기`}
          checked={kept}
          disabled={!side.keepable}
          onChange={onKeep}
        />
        {side.keepable
          ? "이 이름으로 남기기"
          : "비활성 품종이라 남길 수 없습니다"}
      </span>
    </label>
  );
}

function SideLine({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </span>
  );
}

function Effects({
  kept,
  merged,
}: {
  kept: VarietyMergeSide;
  merged: VarietyMergeSide;
}) {
  return (
    <DialogSection
      title={`합치면 ${withParticle(kept.name, "이/가")} 이렇게 됩니다`}
    >
      <DialogTable>
        <tbody>
          {mergeEffects(kept, merged).map((effect) => (
            <tr key={effect.label}>
              <th
                scope="row"
                className="w-1/3 font-normal text-muted-foreground"
              >
                {effect.label}
              </th>
              <td className="py-1.5 text-right break-words">
                {effect.before ? (
                  <>
                    <del className="font-normal text-muted-foreground">
                      {effect.before}
                    </del>{" "}
                    <span className="font-semibold">{effect.after}</span>
                  </>
                ) : (
                  effect.after
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </DialogTable>
    </DialogSection>
  );
}

function GenusCheck({
  kept,
  merged,
  checked,
  disabled,
  onCheck,
}: {
  kept: VarietyMergeSide;
  merged: VarietyMergeSide;
  checked: boolean;
  disabled: boolean;
  onCheck: (checked: boolean) => void;
}) {
  const rows = [
    { label: "이름", values: [kept.name, merged.name] },
    { label: "속", values: [kept.genus, merged.genus], differs: true },
    {
      label: "난 묶음",
      values: [`${kept.orchidGroupCount}개`, `${merged.orchidGroupCount}개`],
    },
    {
      label: "전표 품목",
      values: [`${kept.salesItemCount}건`, `${merged.salesItemCount}건`],
    },
  ];
  return (
    <>
      <DialogNotice tone="bad">
        <strong>속이 서로 다릅니다.</strong> 이름이 비슷해도 다른 품종일 수
        있습니다.
      </DialogNotice>
      <DialogTable className="table-fixed">
        <thead>
          <tr>
            <td className="w-1/4" />
            <th scope="col">남는 품종</th>
            <th scope="col">사라지는 품종</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="font-normal text-muted-foreground">
                {row.label}
              </th>
              {row.values.map((value, index) => (
                <td
                  key={index}
                  className={cn(
                    "py-1.5 font-semibold break-words",
                    row.differs && "text-destructive",
                  )}
                >
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </DialogTable>
      <CardFields>
        <CardLine as="label">
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-primary max-lg:size-5"
            checked={checked}
            disabled={disabled}
            onChange={(event) => onCheck(event.target.checked)}
          />
          속이 잘못 적힌 것이고, 같은 품종이 맞습니다
        </CardLine>
      </CardFields>
    </>
  );
}
