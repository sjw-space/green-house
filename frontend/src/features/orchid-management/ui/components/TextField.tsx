"use client";

import type { ReactNode } from "react";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { Textarea } from "@/shared/ui/primitives/textarea";

/** A label over its field, in the panel beside the plan of beds. */
export const PANEL_FIELD_CLASS = "text-meta font-normal text-muted-foreground";

export default function TextField({
  disabled = false,
  label,
  labelHidden = false,
  min,
  max,
  onBlur,
  onChange,
  required = false,
  step,
  type = "text",
  value,
}: {
  disabled?: boolean;
  label: string;
  /** Where the label is drawn outside the field. */
  labelHidden?: boolean;
  max?: number;
  min?: number;
  onBlur?: () => void;
  onChange: (value: string) => void;
  required?: boolean;
  step?: number;
  type?: "date" | "number" | "text";
  value: string;
}) {
  return (
    <FormField
      className={PANEL_FIELD_CLASS}
      label={label}
      labelClassName={labelHidden ? "sr-only" : undefined}
    >
      <Input
        className="h-8 px-2"
        disabled={disabled}
        max={type === "number" ? max : undefined}
        min={type === "number" ? (min ?? 0) : undefined}
        required={required}
        step={type === "number" ? step : undefined}
        type={type}
        value={value}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}

export function SelectField({
  children,
  disabled = false,
  label,
  labelHidden = false,
  onChange,
  value,
}: {
  children: ReactNode;
  disabled?: boolean;
  label: string;
  labelHidden?: boolean;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <FormField
      className={PANEL_FIELD_CLASS}
      label={label}
      labelClassName={labelHidden ? "sr-only" : undefined}
    >
      <NativeSelect
        className="h-8 px-2"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </NativeSelect>
    </FormField>
  );
}

export function MemoField({
  disabled = false,
  labelHidden = false,
  value,
  onChange,
}: {
  disabled?: boolean;
  labelHidden?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField
      className={PANEL_FIELD_CLASS}
      label="메모"
      labelClassName={labelHidden ? "sr-only" : undefined}
    >
      <Textarea
        className="min-h-16 px-2 py-1.5"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}
