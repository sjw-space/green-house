import type { SegmentedOption } from "@/shared/ui/SegmentedControl";

/**
 * A tab shaped like a file folder's: the picked one opens into what is below it. The detail's own
 * tabs and the status filter above a table look the same. The row that holds them draws the line
 * below (`border-b border-input`), which the picked tab covers.
 */
export function folderTabClass(active: boolean) {
  return `-mb-px h-9 shrink-0 rounded-t-sm border border-input px-3 text-sm whitespace-nowrap max-lg:h-10.5 max-lg:px-2.5 max-lg:text-[0.9375rem] focus-visible:-outline-offset-2 disabled:opacity-60 ${
    active
      ? "border-b-white bg-white font-semibold text-foreground"
      : "bg-panel text-foreground-subtle hover:bg-accent"
  }`;
}

/** Status filter of a table inside the detail, in place of its title (`DataTable filterTabs`). */
export function FilterTabs<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      data-folder-tabs
      className="flex flex-wrap gap-1"
    >
      {options.map((option) => {
        const pressed = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={pressed}
            disabled={disabled || option.disabled}
            className={folderTabClass(pressed)}
            onClick={() => {
              if (!pressed) onChange(option.value);
            }}
          >
            {option.label}
            {option.count != null && (
              <span className="ml-1 tabular-nums">
                {option.count.toLocaleString("ko-KR")}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
