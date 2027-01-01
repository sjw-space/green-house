"use client";

import { useId, useState, type ReactNode } from "react";
import type {
  MaterialPayload,
  Variety,
  VarietyPayload,
} from "../../model/types";

import { ColorField } from "../common/ColorField";
import { PotSizeInput } from "../common/PotSizeInput";
import { VarietyCreatableFields } from "../common/VarietyCreatableFields";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardLine, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";

type InventoryDialogProps =
  | {
      kind: "variety";
      open: boolean;
      varieties: Variety[];
      onClose: () => void;
      onSubmit: (values: VarietyPayload) => Promise<void>;
    }
  | {
      kind: "material";
      open: boolean;
      onClose: () => void;
      onSubmit: (values: MaterialPayload) => Promise<void>;
    };

export function InventoryDialog(props: InventoryDialogProps) {
  if (!props.open) return null;

  return props.kind === "variety" ? (
    <VarietyDialogForm
      varieties={props.varieties}
      onClose={props.onClose}
      onSubmit={props.onSubmit}
    />
  ) : (
    <MaterialDialogForm onClose={props.onClose} onSubmit={props.onSubmit} />
  );
}

/** The window of both forms. It stays open with the message when the save fails. */
function RegisterFrame({
  title,
  phoneBack,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  phoneBack: string;
  onClose: () => void;
  /** A message instead of a promise when the form is not ready. */
  onSubmit: () => Promise<void> | string;
  children: ReactNode;
}) {
  const formId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const result = onSubmit();
    if (typeof result === "string") {
      setError(result);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await result;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "등록하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogFrame
      title={title}
      width="max-w-2xl"
      phoneBack={phoneBack}
      form
      saving={saving}
      error={error}
      actions={
        <Button form={formId} type="submit" disabled={saving}>
          {saving ? "등록 중" : "등록"}
        </Button>
      }
      onClose={onClose}
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {children}
      </form>
    </DialogFrame>
  );
}

function VarietyDialogForm({
  onClose,
  onSubmit,
  varieties,
}: {
  onClose: () => void;
  onSubmit: (values: VarietyPayload) => Promise<void>;
  varieties: Variety[];
}) {
  const [form, setForm] = useState<VarietyPayload>({
    genus: "",
    name: "",
    unnamed: false,
    alias: "",
    defaultPotSize: "",
    color: null,
    description: "",
    memo: "",
  });

  function submit() {
    const genus = form.genus.trim();
    const name = form.unnamed ? "" : form.name.trim();

    if (!genus || (!name && !form.unnamed)) {
      return form.unnamed
        ? "속을 입력해주세요."
        : "속과 품종명을 입력해주세요.";
    }
    return onSubmit({ ...form, genus, name });
  }

  return (
    <RegisterFrame
      title="새 품종 등록"
      phoneBack="품종 목록"
      onClose={onClose}
      onSubmit={submit}
    >
      <CardFields>
        <CardRow columns={2}>
          <VarietyCreatableFields
            genus={form.genus}
            name={form.name}
            unnamed={form.unnamed}
            varieties={varieties}
            onGenusChange={(value) =>
              setForm((current) => ({ ...current, genus: value }))
            }
            onNameChange={(value) =>
              setForm((current) => ({ ...current, name: value }))
            }
          />
        </CardRow>
        <CardRow>
          <CardLine as="label">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary max-lg:size-5"
              checked={form.unnamed}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  unnamed: event.target.checked,
                }))
              }
            />
            아직 이름이 없음 (번호 자동)
          </CardLine>
        </CardRow>
      </CardFields>
      <CardFields>
        <CardRow columns={2}>
          <FormField label="별칭">
            <Input
              value={form.alias}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  alias: event.target.value,
                }))
              }
            />
          </FormField>
          <PotSizeInput
            label="기본 화분"
            value={form.defaultPotSize}
            onChange={(value) =>
              setForm((current) => ({ ...current, defaultPotSize: value }))
            }
          />
        </CardRow>
        <CardRow>
          <CardLine>
            <ColorField
              color={form.color}
              onChange={(color) =>
                setForm((current) => ({ ...current, color }))
              }
            />
          </CardLine>
        </CardRow>
      </CardFields>
      <CardFields>
        <CardRow>
          <FormField label="설명">
            <Textarea
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </FormField>
          <FormField label="메모">
            <Textarea
              value={form.memo}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  memo: event.target.value,
                }))
              }
            />
          </FormField>
        </CardRow>
      </CardFields>
    </RegisterFrame>
  );
}

function MaterialDialogForm({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (values: MaterialPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<MaterialPayload>({
    category: "자재",
    name: "",
    manufacturer: "",
    specification: "",
    stockQuantity: "",
    storageLocation: "",
    usage: "",
  });

  return (
    <RegisterFrame
      title="새 자재 등록"
      phoneBack="자재 목록"
      onClose={onClose}
      onSubmit={() => onSubmit(form)}
    >
      <CardFields>
        <CardRow columns={2}>
          {" "}
          <FormField label="자재 종류">
            <NativeSelect
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  category: event.target.value as MaterialPayload["category"],
                }))
              }
            >
              <option value="자재">자재</option>
              <option value="농약">농약</option>
              <option value="비료">비료</option>
            </NativeSelect>
          </FormField>
          <FormField label="자재명" required>
            <Input
              required
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
            />
          </FormField>
          <FormField label="제조사">
            <Input
              value={form.manufacturer}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  manufacturer: event.target.value,
                }))
              }
            />
          </FormField>
          <FormField label="규격/용량">
            <Input
              value={form.specification}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  specification: event.target.value,
                }))
              }
            />
          </FormField>
        </CardRow>
      </CardFields>
      <CardFields>
        <CardRow columns={2}>
          <FormField label="현재 수량">
            <Input
              value={form.stockQuantity}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  stockQuantity: event.target.value,
                }))
              }
            />
          </FormField>
          <FormField label="보관 위치">
            <Input
              value={form.storageLocation}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  storageLocation: event.target.value,
                }))
              }
            />
          </FormField>
        </CardRow>
        <CardRow>
          <FormField label="사용 방법">
            <Textarea
              value={form.usage}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  usage: event.target.value,
                }))
              }
            />
          </FormField>
        </CardRow>
      </CardFields>
    </RegisterFrame>
  );
}
