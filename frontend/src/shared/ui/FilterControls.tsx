import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export function FilterPanel({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-md border border-border bg-white p-3 shadow-sm">
      {children}
    </section>
  );
}

/** A condition in the filter popover: the name on the left. Phones put it above, in the sheet. */
export const filterRowClassName =
  "block lg:grid lg:grid-cols-[5.25rem_minmax(0,1fr)] lg:items-center lg:gap-x-2 lg:py-1";
export const filterRowLabelClassName =
  "text-sm text-foreground-subtle max-lg:mb-1 max-lg:block lg:text-meta lg:text-muted-foreground";

function FilterField({
  children,
  hideLabel = false,
  label,
}: {
  children: ReactNode;
  hideLabel?: boolean;
  label: string;
}) {
  return (
    <label className={hideLabel ? undefined : filterRowClassName}>
      <span className={hideLabel ? "sr-only" : filterRowLabelClassName}>
        {label}
      </span>
      {children}
    </label>
  );
}

export function FilterInput({
  className,
  hideLabel = false,
  label,
  onChange,
  placeholder,
  value,
}: {
  className?: string;
  hideLabel?: boolean;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  return (
    <FilterField hideLabel={hideLabel} label={label}>
      <input
        className={cn(
          "h-8 w-full rounded-sm border border-input px-2 text-sm outline-none focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary",
          !hideLabel && "min-w-0 max-lg:h-11 max-lg:text-base",
          className,
        )}
        placeholder={placeholder}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FilterField>
  );
}

export function FilterSelect({
  children,
  label,
  onChange,
  value,
}: {
  children: ReactNode;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <FilterField label={label}>
      <select
        aria-label={label}
        className="h-8 w-full min-w-0 rounded-sm border border-input bg-white px-2 text-sm max-lg:h-11 max-lg:text-base"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </FilterField>
  );
}

export function FilterDateRange({
  from,
  onFromChange,
  onToChange,
  to,
}: {
  from: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  to: string;
}) {
  return (
    <div className={filterRowClassName}>
      <span className={filterRowLabelClassName}>기간</span>
      <div
        aria-label="기간"
        role="group"
        className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 max-lg:[&_input]:h-11 lg:[&_input]:h-8"
      >
        <input
          className="h-10 w-full min-w-0 rounded-sm border border-input px-2 text-sm"
          aria-label="시작일"
          type="date"
          value={from}
          onChange={(event) => onFromChange(event.target.value)}
        />
        <span aria-hidden="true" className="text-muted-foreground">
          ~
        </span>
        <input
          className="h-10 w-full min-w-0 rounded-sm border border-input px-2 text-sm"
          aria-label="종료일"
          type="date"
          value={to}
          onChange={(event) => onToChange(event.target.value)}
        />
      </div>
    </div>
  );
}

export function FilterResetButton({
  className = "",
  label = "초기화",
  onClick,
}: {
  className?: string;
  label?: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "inline-flex h-8 items-center justify-center rounded-sm border border-input bg-white px-3 text-sm text-foreground-subtle hover:bg-panel max-lg:h-9 lg:mt-6",
        className,
      )}
      type="button"
      onClick={onClick}
    >
      {label}
    </button>
  );
}

export function FilterSearchButton({
  className = "",
  disabled = false,
}: {
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center gap-2 rounded-sm bg-primary px-3 text-sm text-white disabled:opacity-60 lg:mt-6",
        className,
      )}
      type="submit"
      disabled={disabled}
    >
      <Search className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
      <span className="sr-only">검색</span>
    </button>
  );
}

export function FilterCheck({
  checked,
  className,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  className?: string;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={cn("inline-flex items-center gap-2", className)}>
      <input
        className="h-4 w-4 shrink-0 accent-primary"
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
