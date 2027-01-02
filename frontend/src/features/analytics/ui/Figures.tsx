import type { Figure } from "../lib/figures";

/** 넓은 화면의 합계 줄. 상자 없이 세로선으로만 나눈다. */
export function Figures({
  figures,
  label,
}: {
  figures: readonly Figure[];
  label: string;
}) {
  // One short note fits next to its number when the row is wide; two notes always go below.
  const inline = figures.every((figure) => figure.notes.length <= 1);
  return (
    <section aria-label={label} className="@container shrink-0 px-5 pt-1 pb-3">
      <div className="grid auto-cols-fr grid-flow-col">
        {figures.map((figure) => (
          <div
            key={figure.label}
            className="min-w-0 border-l border-border-subtle pr-2 pl-2.5 first:border-l-0 first:pl-0 @min-[82rem]:pl-4"
          >
            <p className="flex flex-wrap gap-x-2 text-meta text-muted-foreground">
              {figure.label}
              {figure.badge ? (
                <span className="text-warning">{figure.badge}</span>
              ) : null}
            </p>
            <div
              className={
                inline
                  ? "@min-[82rem]:flex @min-[82rem]:flex-wrap @min-[82rem]:items-baseline @min-[82rem]:gap-x-2"
                  : undefined
              }
            >
              <p className="text-xl leading-6.5 font-semibold whitespace-nowrap tabular-nums">
                {figure.value}
                {figure.unit ? (
                  <span className="ml-0.5 text-sm font-normal">
                    {figure.unit}
                  </span>
                ) : null}
              </p>
              {figure.notes.map((note) => (
                <p
                  key={note}
                  className="text-meta break-keep text-muted-foreground tabular-nums"
                >
                  {note}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
