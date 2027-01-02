"use client";

import { useState } from "react";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import {
  DialogFrame,
  DialogNotice,
  DialogSection,
} from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Button } from "@/shared/ui/primitives/button";
import { useMarkEntered } from "@/shared/ui/primitives/dialog";
import { Input } from "@/shared/ui/primitives/input";
import type { SalesSlipPhotoInput } from "../../api/types";
import type { PhotoRegion, PhotoRegionDraft } from "../../lib/photoRegions";
import { SalesSlipCropper } from "./SalesSlipCropper";

/** Of the photo's width or height. Smaller than this is not a slip. */
const MIN_SIZE = 0.005;

const REGION_FIELDS = [
  ["x", "왼쪽"],
  ["y", "위쪽"],
  ["width", "너비"],
  ["height", "높이"],
] as const satisfies readonly (readonly [keyof PhotoRegion, string])[];

export function SalesSlipRegionEditor({
  photo,
  regions,
  selectedId,
  busy,
  error,
  onApply,
  onClose,
}: {
  photo: SalesSlipPhotoInput;
  regions: PhotoRegionDraft[];
  selectedId?: string;
  busy: boolean;
  error: string | null;
  onApply: (regions: PhotoRegionDraft[]) => Promise<void>;
  onClose: () => void;
}) {
  const [drafts, setDrafts] = useState(regions);
  const applicable =
    drafts.length > 0 &&
    drafts.every(
      ({ region }) => region.width >= MIN_SIZE && region.height >= MIN_SIZE,
    );
  return (
    <DialogFrame
      title={regions.length ? "전표 영역 수정" : "직접 영역 선택"}
      context="전표 전체가 들어오도록 사각형을 그리세요. 사각형 안쪽은 이동, 모서리는 크기 조절입니다."
      width="max-w-5xl"
      phoneBack="사진으로 등록"
      form
      holdOpen
      saving={busy}
      savingNote="전표 사진을 만드는 동안 닫을 수 없습니다."
      error={error}
      actions={
        <Button
          disabled={busy || !applicable}
          onClick={() => void onApply(drafts)}
        >
          {busy
            ? "전표 사진 만드는 중…"
            : regions.length
              ? "수정 적용"
              : "선택한 영역 적용"}
        </Button>
      }
      onClose={onClose}
    >
      <RegionFields
        photo={photo}
        drafts={drafts}
        setDrafts={setDrafts}
        initialSelectedId={selectedId ?? regions[0]?.id ?? null}
        initialDrawing={!selectedId}
        busy={busy}
      />
    </DialogFrame>
  );
}

function RegionFields({
  photo,
  drafts,
  setDrafts,
  initialSelectedId,
  initialDrawing,
  busy,
}: {
  photo: SalesSlipPhotoInput;
  drafts: PhotoRegionDraft[];
  setDrafts: (
    next:
      | PhotoRegionDraft[]
      | ((current: PhotoRegionDraft[]) => PhotoRegionDraft[]),
  ) => void;
  initialSelectedId: string | null;
  initialDrawing: boolean;
  busy: boolean;
}) {
  const markEntered = useMarkEntered();
  const [selected, setSelected] = useState(initialSelectedId);
  const [drawing, setDrawing] = useState(initialDrawing);
  const current = drafts.find((region) => region.id === selected);

  function setSide(side: keyof PhotoRegion, percent: number) {
    const value = percent / 100;
    if (!Number.isFinite(value)) return;
    setDrafts((items) =>
      items.map((item) => {
        if (item.id !== selected) return item;
        const least = side === "width" || side === "height" ? MIN_SIZE : 0;
        const region = {
          ...item.region,
          [side]: Math.max(least, Math.min(1, value)),
        };
        region.x = Math.min(region.x, 1 - region.width);
        region.y = Math.min(region.y, 1 - region.height);
        return { ...item, region };
      }),
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <SegmentedControl
          label="사각형으로 할 일"
          value={drawing ? "draw" : "edit"}
          disabled={busy}
          options={[
            { value: "draw", label: "새 영역 추가" },
            {
              value: "edit",
              label: "전표 영역 수정",
              disabled: drafts.length === 0,
            },
          ]}
          onChange={(mode) => setDrawing(mode === "draw")}
        />
        <p className="text-meta text-muted-foreground">
          {drafts.length}개 ·{" "}
          {drawing ? "빈 곳을 드래그해 전표 영역 선택" : "사각형을 선택해 수정"}
        </p>
        <Button
          variant="destructive-outline"
          className="ml-auto"
          disabled={busy || !current || current.locked}
          onClick={() => {
            markEntered();
            setDrafts((items) => items.filter((item) => item.id !== selected));
            setSelected(null);
          }}
        >
          선택 영역 제거
        </Button>
      </div>
      <SalesSlipCropper
        photo={photo}
        regions={drafts}
        selectedId={selected}
        drawing={drawing}
        disabled={busy}
        onSelect={(id) => {
          setSelected(id ?? null);
          setDrawing(false);
        }}
        onChange={(next) => {
          markEntered();
          setDrafts(next);
        }}
        onCreated={(id) => {
          setSelected(id);
          setDrawing(false);
        }}
      />
      {current ? (
        <DialogSection title="선택 영역 위치·크기 (%)">
          <fieldset disabled={busy || current.locked}>
            <CardFields className="[--card-label:52px]">
              <CardRow columns={2}>
                {REGION_FIELDS.map(([side, label]) => (
                  <FormField key={side} label={label}>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      value={Math.round(current.region[side] * 1000) / 10}
                      onChange={(event) =>
                        setSide(side, Number(event.target.value))
                      }
                    />
                  </FormField>
                ))}
              </CardRow>
            </CardFields>
          </fieldset>
          {current.locked ? (
            <DialogNotice>
              저장 완료 또는 저장 결과 확인 중인 전표는 영역을 변경할 수
              없습니다.
            </DialogNotice>
          ) : null}
        </DialogSection>
      ) : null}
    </>
  );
}
