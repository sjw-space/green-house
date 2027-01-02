import { LoaderCircle } from "lucide-react";
import { cn } from "@/shared/lib/cn";

/** A group of orchid groups that matches a search: one row of a list. */
export function RelatedGroupButton({
  disabled,
  kind,
  loading = false,
  name,
  pressed,
  summary,
  onClick,
}: {
  disabled: boolean;
  kind: "DERIVED" | "COLLECTION";
  loading?: boolean;
  name: string;
  pressed: boolean;
  /** How many groups and pots: "4묶음 240분". */
  summary: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      className={cn(
        "flex h-9 w-full items-center gap-2 px-2 text-left text-sm outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        pressed ? "bg-map-selected-soft" : "bg-white hover:bg-panel",
      )}
      onClick={onClick}
    >
      <span className="shrink-0 text-meta text-muted-foreground">
        {kind === "DERIVED" ? "자동" : "사용자"}
      </span>
      <span
        className="min-w-0 flex-1 truncate font-semibold text-foreground"
        title={name}
      >
        {name}
      </span>
      {loading ? (
        <LoaderCircle
          aria-label="불러오는 중"
          className="size-4 shrink-0 animate-spin text-muted-foreground"
        />
      ) : (
        <span className="shrink-0 text-meta text-foreground-subtle tabular-nums">
          {summary}
        </span>
      )}
    </button>
  );
}
