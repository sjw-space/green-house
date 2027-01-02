import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/** An on/off line for the phone's forms: the name on the left, the switch at the end. */
export function PhoneSwitch({
  checked,
  disabled = false,
  label,
  note,
  className,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: ReactNode;
  /** Below the name. */
  note?: ReactNode;
  className?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={cn(
        "flex min-h-12 w-full items-center gap-3 py-1.5 text-left disabled:opacity-60",
        className,
      )}
      onClick={() => onChange(!checked)}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-base">{label}</span>
        {note ? (
          <span className="block text-sm break-keep text-muted-foreground">
            {note}
          </span>
        ) : null}
      </span>
      <PhoneSwitchTrack checked={checked} />
    </button>
  );
}

/** The switch itself, for a button of another shape. */
export function PhoneSwitchTrack({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative h-6.5 w-11.5 shrink-0 rounded-full border transition-colors",
        checked ? "border-primary bg-primary" : "border-input bg-panel",
      )}
    >
      <span
        className={cn(
          "absolute top-1/2 size-5 -translate-y-1/2 rounded-full bg-white shadow-sm ring-1 ring-black/10 transition-[left]",
          checked ? "left-[calc(100%-1.375rem)]" : "left-0.5",
        )}
      />
    </span>
  );
}
