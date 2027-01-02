import { useId, type ReactNode } from "react";
import {
  ReviewField,
  ReviewReason,
  useReviewCell,
  type InputReview,
} from "./InputReview";
import { InfoPopover } from "@/shared/ui/InfoPopover";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { Label } from "@/shared/ui/primitives/label";
import { CardCell, useInCard } from "@/shared/ui/CardFields";
import { cn } from "@/shared/lib/cn";

export function TextField({
  disabled = false,
  hint,
  info,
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
  hint?: ReactNode;
  /** Shown from the `?` beside the label. */
  info?: ReactNode;
  label: string;
  maxLength?: number;
  min?: number;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  review?: InputReview;
  /** In a box: a word at the right end of the field. */
  trailing?: string;
  type?: "date" | "number" | "text";
  value: string;
}) {
  const id = useId();
  const inCard = useInCard();
  const reviewCell = useReviewCell(review);
  const popover = info ? <InfoPopover label={label}>{info}</InfoPopover> : null;
  const input = (
    <Input
      id={id}
      aria-describedby={
        !inCard
          ? `${id}-review`
          : [trailing && `${id}-trailing`, review && `${id}-review`]
              .filter(Boolean)
              .join(" ") || undefined
      }
      className={cn(
        !inCard && "mt-1",
        !inCard && review && "border-amber-500 bg-amber-50",
      )}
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

  if (inCard)
    return (
      <CardCell
        {...reviewCell}
        hint={hint}
        label={
          <>
            <CellLabel id={id} label={label} required={required} />
            {popover}
          </>
        }
      >
        {trailing ? (
          <span className="flex items-center gap-2">
            {input}
            <span
              id={`${id}-trailing`}
              className="shrink-0 text-meta text-label"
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
  return (
    <ReviewField id={`${id}-review`} review={review} className="block w-full">
      <div className="flex items-center gap-0.5 whitespace-nowrap">
        <Label htmlFor={id} className="text-sm">
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </Label>
        {popover}
      </div>
      {input}
      {hint ? (
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </ReviewField>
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

export function SelectField({
  children,
  disabled = false,
  required = false,
  review,
  label,
  onChange,
  value,
}: {
  children: ReactNode;
  disabled?: boolean;
  required?: boolean;
  review?: InputReview;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const id = useId();
  const inCard = useInCard();
  if (inCard)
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
  return (
    <ReviewField id={`${id}-review`} review={review} className="block">
      <div className="flex items-center whitespace-nowrap">
        <Label htmlFor={id} className="text-sm">
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </Label>
      </div>
      <NativeSelect
        id={id}
        aria-describedby={`${id}-review`}
        required={required}
        className={cn("mt-1", review && "border-amber-500 bg-amber-50")}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </NativeSelect>
    </ReviewField>
  );
}
