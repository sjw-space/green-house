import { useState, type ComponentProps } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";

/** `‹ 1 / 2쪽 ›`. Give it a key per paper: it remembers the page count while a page loads. */
export function PhotoPager({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  /** Comes with the page. */
  pageCount?: number | null;
  onChange: (page: number) => void;
}) {
  const [known, setKnown] = useState(pageCount);
  if (pageCount != null && pageCount !== known) setKnown(pageCount);
  const count = pageCount ?? known;
  return (
    <div className="flex items-center gap-1">
      <PanelButton
        label="이전 쪽"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
      </PanelButton>
      <span
        aria-live="polite"
        className="text-xs whitespace-nowrap tabular-nums lg:text-meta"
      >
        {page}
        {count != null && ` / ${count}`}쪽
      </span>
      <PanelButton
        label="다음 쪽"
        disabled={page >= (count ?? page)}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight aria-hidden="true" className="size-4" />
      </PanelButton>
    </div>
  );
}

/** An icon in the header line of a photo. */
export function PanelButton({
  label,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "variant" | "size"> & {
  label: string;
}) {
  return (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label={label}
      title={label}
      className={cn("max-lg:size-10", className)}
      {...props}
    />
  );
}
