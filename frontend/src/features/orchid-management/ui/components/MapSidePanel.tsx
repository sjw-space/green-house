import type { ReactNode } from "react";
import { Button } from "@/shared/ui/primitives/button";

/** A form that takes the place of the list beside the plan of beds. */
export default function MapSidePanel({
  children,
  closeDisabled = false,
  description,
  title,
  onClose,
}: {
  children: ReactNode;
  closeDisabled?: boolean;
  description?: ReactNode;
  title: ReactNode;
  onClose: () => void;
}) {
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
        <h2 className="min-w-0 truncate text-base font-semibold text-foreground">
          {title}
        </h2>
        <Button
          variant="outline"
          size="sm"
          disabled={closeDisabled}
          onClick={onClose}
        >
          닫기
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {description ? (
          <div className="text-sm text-label">{description}</div>
        ) : null}
        {children}
      </div>
    </section>
  );
}

/** Something to know before saving. */
export function PanelWarning({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-sm border border-[#d9ae62] bg-warning-soft px-2.5 py-1.75 text-sm text-warning">
      {children}
    </p>
  );
}
