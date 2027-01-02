import type { Route } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/** A part of the page: its name, where to see more, and its content. */
export function DashboardSection({
  children,
  className,
  links,
  note,
  title,
}: {
  children: ReactNode;
  className?: string;
  links?: { href: string; label: string }[];
  note?: string;
  title: string;
}) {
  return (
    <section className={className}>
      <div className="flex min-h-11.25 items-center gap-2 px-5">
        <h2 className="shrink-0 text-sm font-semibold">{title}</h2>
        {note ? (
          <p className="min-w-0 truncate text-meta text-muted-foreground">
            {note}
          </p>
        ) : null}
        {links ? (
          <div className="ml-auto flex shrink-0 gap-3">
            {links.map((link) => (
              <ScreenLink key={link.href} href={link.href}>
                {link.label}
              </ScreenLink>
            ))}
          </div>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function ScreenLink({ children, href }: { children: string; href: string }) {
  return (
    <Link
      className="inline-flex h-8 items-center gap-0.5 text-sm text-primary-strong hover:underline"
      href={href as Route}
    >
      {children}
      <ChevronRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}

/** Figures by name, one to a line. */
export function DashboardFigures({ children }: { children: ReactNode }) {
  return <dl className="px-5 pb-1.5">{children}</dl>;
}

export function DashboardFigure({
  label,
  note,
  tone,
  unit,
  value,
}: {
  label: ReactNode;
  note?: string;
  /** Only for what is left to do. */
  tone?: "info";
  unit: string;
  value: string;
}) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3 border-b border-border-subtle text-sm whitespace-nowrap last:border-b-0">
      <dt className="text-foreground-subtle">{label}</dt>
      <dd className="flex min-w-0 items-baseline tabular-nums">
        {note ? (
          <span className="mr-2 truncate text-meta text-muted-foreground">
            {note}
          </span>
        ) : null}
        <span className={cn("font-semibold", tone === "info" && "text-info")}>
          {value}
        </span>
        <span className="ml-0.5">{unit}</span>
      </dd>
    </div>
  );
}

const headClass =
  "h-7.5 border-b border-border-subtle px-2 text-meta font-normal whitespace-nowrap text-muted-foreground";
const cellClass =
  "h-9 truncate border-b border-border-subtle px-2 py-1 whitespace-nowrap";

export const dashboardTable = {
  table:
    "w-full table-fixed border-separate border-spacing-0 text-sm tabular-nums",
  head: headClass,
  cell: cellClass,
  noHead: `${headClass} w-10 pl-0 text-right`,
  no: `${cellClass} pl-0 text-right text-muted-foreground`,
  link: "text-primary-strong underline decoration-primary/40 underline-offset-3 hover:decoration-current",
} as const;
