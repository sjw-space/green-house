import type { ReactNode } from "react";
import { Funnel, Search } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export function FilterPanel({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="rounded-md border border-border bg-white p-3 shadow-sm">
      {children}
      {footer ? (
        <div className="mt-2 flex flex-wrap gap-4 border-t border-border-subtle pt-2 text-sm font-semibold text-[#46544a]">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

export function FilterGrid({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  return <div className={`grid gap-2 ${className}`}>{children}</div>;
}

/** A condition in the filter popover: the name on the left. Phones put it above, in the sheet. */
export const filterRowClassName =
  "block lg:grid lg:grid-cols-[5.25rem_minmax(0,1fr)] lg:items-center lg:gap-x-2 lg:py-1";
export const filterRowLabelClassName =
  "text-sm text-foreground-subtle max-lg:mb-1 max-lg:block lg:text-meta lg:text-muted-foreground";

export function FilterField({
  children,
  hideLabel = false,
  label,
  layout = "stacked",
}: {
  children: ReactNode;
  hideLabel?: boolean;
  label: string;
  layout?: "stacked" | "row";
}) {
  return (
    <label className={layout === "row" ? filterRowClassName : undefined}>
      <span
        className={
          hideLabel
            ? "sr-only"
            : layout === "row"
              ? filterRowLabelClassName
              : "mb-1 block text-sm font-semibold text-foreground-subtle"
        }
      >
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
  layout = "stacked",
  onChange,
  placeholder,
  type = "text",
  value,
}: {
  className?: string;
  hideLabel?: boolean;
  label: string;
  layout?: "stacked" | "row";
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  value: string;
}) {
  return (
    <FilterField hideLabel={hideLabel} label={label} layout={layout}>
      <input
        className={cn(
          "h-8 w-full rounded-sm border border-input px-2 text-sm outline-none focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary",
          layout === "row" && "min-w-0 max-lg:h-11 max-lg:text-base",
          className,
        )}
        placeholder={placeholder}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FilterField>
  );
}

export function FilterSelect({
  children,
  className,
  label,
  layout = "stacked",
  onChange,
  value,
}: {
  children: ReactNode;
  className?: string;
  label: string;
  layout?: "stacked" | "row";
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <FilterField label={label} layout={layout}>
      <select
        aria-label={layout === "row" ? label : undefined}
        className={cn(
          "h-10 w-full min-w-0 rounded-sm border border-input bg-white px-2 text-sm",
          layout === "row" && "max-lg:h-11 max-lg:text-base lg:h-8",
          className,
        )}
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
  layout = "stacked",
  onFromChange,
  onToChange,
  to,
}: {
  from: string;
  layout?: "stacked" | "row";
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  to: string;
}) {
  return (
    <div className={layout === "row" ? filterRowClassName : undefined}>
      <span
        className={
          layout === "row"
            ? filterRowLabelClassName
            : "mb-1 block text-sm font-semibold text-foreground-subtle"
        }
      >
        기간
      </span>
      <div
        aria-label="기간"
        role="group"
        className={
          layout === "row"
            ? "grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 max-lg:gap-1.5 lg:gap-1.5 max-lg:[&_input]:h-11 lg:[&_input]:h-8"
            : "grid grid-cols-[1fr_auto_1fr] items-center gap-2"
        }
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

export function FilterToggleButton({
  activeCount = 0,
  controls,
  expanded,
  iconOnly = false,
  onClick,
}: {
  activeCount?: number;
  controls: string;
  expanded: boolean;
  iconOnly?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-controls={controls}
      aria-expanded={expanded}
      aria-label={`필터 ${expanded ? "접기" : "펼치기"}${activeCount > 0 ? `, ${activeCount}개 적용` : ""}`}
      className={cn(
        "relative inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-white px-3 text-sm font-semibold whitespace-nowrap text-foreground-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-strong",
        iconOnly && "w-8 gap-0 px-0",
      )}
      type="button"
      onClick={onClick}
    >
      <Funnel aria-hidden="true" className="h-4 w-4" strokeWidth={1.8} />
      <span className={iconOnly ? "sr-only" : undefined}>필터</span>
      {activeCount > 0 ? (
        <span
          className={cn(
            "rounded bg-accent px-1.5 text-xs text-accent-foreground",
            iconOnly && "absolute -top-1 -right-1 px-1 text-xxs leading-3",
          )}
        >
          {activeCount}
        </span>
      ) : null}
    </button>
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
  iconOnly = false,
  label = "검색",
  onClick,
  type = "submit",
}: {
  className?: string;
  disabled?: boolean;
  iconOnly?: boolean;
  label?: string;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  return (
    <button
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center gap-2 rounded-sm bg-primary px-3 text-sm text-white disabled:opacity-60 lg:mt-6",
        className,
      )}
      type={type}
      disabled={disabled}
      onClick={onClick}
    >
      <Search className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
      <span className={iconOnly ? "sr-only" : undefined}>{label}</span>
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
