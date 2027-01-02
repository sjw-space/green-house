import { useId, type ReactNode } from "react";
import { ReviewReason, useReviewCell, type InputReview } from "./InputReview";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { CardCell } from "@/shared/ui/CardFields";

/** One field of a `CardFields`. */
export function TextField({
  disabled = false,
  label,
  maxLength,
  min,
  onChange,
  placeholder,
  required = false,
  review,
  trailing,
  type = "text",
  value,
}: {
  disabled?: boolean;
  label: string;
  maxLength?: number;
  min?: number;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  review?: InputReview;
  /** A word at the right end of the field. */
  trailing?: string;
  type?: "date" | "number" | "text";
  value: string;
}) {
  const id = useId();
  const reviewCell = useReviewCell(review);
  const input = (
    <Input
      id={id}
      aria-describedby={
        [trailing && `${id}-trailing`, review && `${id}-review`]
          .filter(Boolean)
          .join(" ") || undefined
      }
      disabled={disabled}
      maxLength={maxLength}
      min={type === "number" ? (min ?? 0) : undefined}
      placeholder={placeholder}
      required={required}
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );

  return (
    <CardCell
      {...reviewCell}
      label={<CellLabel id={id} label={label} required={required} />}
    >
      {trailing ? (
        <span className="flex items-center gap-2">
          {input}
          <span
            id={`${id}-trailing`}
            className="shrink-0 text-meta text-muted-foreground"
          >
            {trailing}
          </span>
        </span>
      ) : (
        input
      )}
      <ReviewReason id={`${id}-review`} review={review} />
    </CardCell>
  );
}

function CellLabel({
  id,
  label,
  required,
}: {
  id: string;
  label: string;
  required: boolean;
}) {
  return (
    <label htmlFor={id}>
      {label}
      {required ? (
        <span aria-hidden="true" className="text-destructive">
          {" "}
          *
        </span>
      ) : null}
    </label>
  );
}

/** One field of a `CardFields`. */
export function SelectField({
  children,
  disabled = false,
  required = false,
  label,
  onChange,
  value,
}: {
  children: ReactNode;
  disabled?: boolean;
  required?: boolean;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const id = useId();
  return (
    <CardCell
      label={<CellLabel id={id} label={label} required={required} />}
      className="has-[select:disabled]:bg-panel"
    >
      <NativeSelect
        id={id}
        required={required}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </NativeSelect>
    </CardCell>
  );
}
