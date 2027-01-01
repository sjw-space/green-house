"use client";

import { isStandardPotSize, POT_SIZE_OPTIONS } from "@/entities/farm/potSizes";
import { FormField } from "@/shared/ui/FormField";
import { NativeSelect } from "@/shared/ui/primitives/native-select";

export function PotSizeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField label={label}>
      <NativeSelect
        className="h-9"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {!isStandardPotSize(value) ? (
          <option disabled value={value}>
            검수 필요: {value}
          </option>
        ) : null}
        {POT_SIZE_OPTIONS.map((option) => (
          <option key={option.value || "unspecified"} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
}
