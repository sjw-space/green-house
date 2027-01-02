import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";

/**
 * A form that takes the place of the list beside the plan of beds. With `actions` its buttons stay
 * at the foot, `취소` among them; without, `닫기` is at the top.
 */
export default function MapSidePanel({
  actions,
  children,
  closeDisabled = false,
  context,
  description,
  error,
  title,
  onClose,
}: {
  actions?: ReactNode;
  children: ReactNode;
  closeDisabled?: boolean;
  /** What the form is about, beside the title. */
  context?: string;
  description?: ReactNode;
  /** Above the buttons at the foot. */
  error?: ReactNode;
  title: ReactNode;
  onClose: () => void;
}) {
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-12 shrink-0 items-center gap-3 border-b border-border px-4">
        <h2
          className={cn(
            "truncate text-base font-semibold text-foreground",
            actions ? "shrink-0" : "min-w-0 flex-1",
          )}
        >
          {title}
        </h2>
        {actions ? (
          context ? (
            <p
              className="min-w-0 flex-1 truncate text-meta text-muted-foreground"
              title={context}
            >
              {context}
            </p>
          ) : null
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={closeDisabled}
            onClick={onClose}
          >
            닫기
          </Button>
        )}
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {description ? (
          <div className="text-sm text-muted-foreground">{description}</div>
        ) : null}
        {children}
      </div>
      {actions ? (
        <>
          {error ? <div className="shrink-0 px-4 pb-3">{error}</div> : null}
          <div className="flex min-h-12 shrink-0 items-center justify-end gap-3 border-t border-border px-4 py-1.75">
            <Button
              variant="outline"
              disabled={closeDisabled}
              onClick={onClose}
            >
              취소
            </Button>
            {actions}
          </div>
        </>
      ) : null}
    </section>
  );
}

/** Something to know before saving. */
export function PanelWarning({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-sm border border-warning-border bg-warning-soft px-2.5 py-1.75 text-sm text-warning">
      {children}
    </p>
  );
}
