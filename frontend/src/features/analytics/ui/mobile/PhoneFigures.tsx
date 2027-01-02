import { DetailStats } from "@/shared/ui/DetailCard";
import type { Figure } from "../../lib/figures";

/** The totals below 1024px: two a line, without boxes. */
export function PhoneFigures({
  figures,
  label,
}: {
  figures: readonly Figure[];
  label: string;
}) {
  return (
    <section
      aria-label={label}
      className="@container border-t border-border bg-white"
    >
      <DetailStats
        items={figures.map((figure) => ({
          label: figure.label,
          value: figure.value,
          unit: figure.unit,
          sub:
            figure.notes.length > 0 || figure.badge ? (
              <span className="break-keep">
                {figure.notes.join(" · ")}
                {figure.badge ? (
                  <span className="block text-warning">{figure.badge}</span>
                ) : null}
              </span>
            ) : undefined,
        }))}
      />
    </section>
  );
}
