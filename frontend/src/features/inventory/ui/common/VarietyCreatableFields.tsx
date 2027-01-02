"use client";

import { useState } from "react";
import type { CSSObjectWithLabel, SingleValue } from "react-select";
import CreatableSelect from "react-select/creatable";
import type { Variety } from "../../model/types";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/primitives/input";
import { phoneFontSize } from "@/shared/ui/reactSelectPhoneFont";
import { menuAboveBars } from "@/shared/ui/reactSelectPhoneMenu";

type SelectOption = {
  label: string;
  value: string;
};

export function VarietyCreatableFields({
  genus,
  genusLabel = "속",
  name,
  nameLabel = "품종명",
  unnamed = false,
  varieties,
  onGenusChange,
  onNameChange,
}: {
  genus: string;
  genusLabel?: string;
  name: string;
  nameLabel?: string;
  /** It gets a number instead of a name. */
  unnamed?: boolean;
  varieties: Variety[];
  onGenusChange: (value: string) => void;
  onNameChange: (value: string) => void;
}) {
  const genusOptions = toOptions(varieties.map((variety) => variety.genus));
  const nameOptions = toOptions(
    varieties
      .filter((variety) => !genus || variety.genus === genus)
      .map((variety) => variety.name),
  );

  return (
    <>
      <FormField label={genusLabel}>
        <CreatableField
          options={genusOptions}
          placeholder="속을 선택하거나 입력"
          value={genus}
          onChange={onGenusChange}
        />
      </FormField>
      <FormField label={nameLabel}>
        {unnamed ? (
          <Input
            className="h-9"
            disabled
            placeholder="등록하면 번호가 붙습니다"
          />
        ) : (
          <CreatableField
            options={nameOptions}
            placeholder="품종명을 선택하거나 입력"
            value={name}
            onChange={onNameChange}
          />
        )}
      </FormField>
    </>
  );
}

/** Leaving the field keeps the typed text as its value, like a plain text input. */
function CreatableField({
  options,
  placeholder,
  value,
  onChange,
}: {
  options: SelectOption[];
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState("");

  function commitDraft() {
    const typed = draft.trim();
    if (!typed) return;
    const existing = options.find(
      (option) => option.value.toLowerCase() === typed.toLowerCase(),
    );
    onChange(existing?.value ?? typed);
  }

  return (
    <CreatableSelect<SelectOption, false>
      formatCreateLabel={(text) => `"${text}" 추가`}
      inputValue={draft}
      isClearable
      menuPosition="fixed"
      noOptionsMessage={() => "검색 결과가 없습니다."}
      options={options}
      placeholder={placeholder}
      styles={selectStyles}
      value={toSelectedOption(value)}
      onBlur={commitDraft}
      onChange={(option) => onChange(readOptionValue(option))}
      onCreateOption={(text) => onChange(text.trim())}
      onInputChange={(text) => setDraft(text)}
    />
  );
}

function toOptions(values: string[]) {
  return [...new Set(values.filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, "ko"))
    .map((value) => ({ label: value, value }));
}

function toSelectedOption(value: string) {
  const trimmed = value.trim();
  return trimmed ? { label: trimmed, value: trimmed } : null;
}

function readOptionValue(option: SingleValue<SelectOption>) {
  return option?.value.trim() ?? "";
}

const selectStyles = {
  ...menuAboveBars,
  control: (base: CSSObjectWithLabel, state: { isFocused: boolean }) => ({
    ...base,
    minHeight: 36,
    borderRadius: 6,
    borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    boxShadow: state.isFocused ? "0 0 0 1px var(--primary)" : "none",
    "&:hover": {
      borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    },
  }),
  valueContainer: (base: CSSObjectWithLabel) => ({
    ...base,
    padding: "0 10px",
  }),
  placeholder: (base: CSSObjectWithLabel) => ({
    ...base,
    color: "var(--muted-foreground)",
    fontSize: 14,
    ...phoneFontSize,
  }),
  input: (base: CSSObjectWithLabel) => ({
    ...base,
    fontSize: 14,
    ...phoneFontSize,
  }),
  singleValue: (base: CSSObjectWithLabel) => ({
    ...base,
    color: "var(--foreground)",
    fontSize: 14,
    fontWeight: 600,
    ...phoneFontSize,
  }),
  menu: (base: CSSObjectWithLabel) => ({
    ...base,
    borderRadius: 8,
    overflow: "hidden",
    zIndex: 50,
  }),
  option: (
    base: CSSObjectWithLabel,
    state: { isSelected: boolean; isFocused: boolean },
  ) => ({
    ...base,
    backgroundColor: state.isSelected
      ? "var(--accent)"
      : state.isFocused
        ? "var(--panel)"
        : "white",
    color: "var(--foreground)",
    padding: "8px 12px",
  }),
} satisfies Record<string, unknown>;
