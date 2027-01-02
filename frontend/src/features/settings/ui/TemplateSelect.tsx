import type { WorkTypeTemplate } from "@/entities/farm/types";
import { getWorkTypeTemplateLabel } from "@/entities/farm/workTypes";
import { NativeSelect } from "@/shared/ui/primitives/native-select";

export function TemplateSelect({
  className = "bg-white",
  disabled = false,
  label,
  templates,
  value,
  onChange,
}: {
  className?: string;
  disabled?: boolean;
  label: string;
  templates: WorkTypeTemplate[];
  value: WorkTypeTemplate;
  onChange: (value: WorkTypeTemplate) => void;
}) {
  return (
    <NativeSelect
      drawn
      aria-label={label}
      className={className}
      disabled={disabled}
      value={value}
      onChange={(event) => onChange(event.target.value as WorkTypeTemplate)}
    >
      {templates.map((template) => (
        <option key={template} value={template}>
          {getWorkTypeTemplateLabel(template)}
        </option>
      ))}
      {!templates.includes(value) ? (
        <option value={value}>{getWorkTypeTemplateLabel(value)}</option>
      ) : null}
    </NativeSelect>
  );
}
