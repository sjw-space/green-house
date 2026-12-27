import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";

export function DashboardPanel({
  children,
  className = "",
  href,
  linkLabel,
  subtitle,
  title,
}: {
  children: ReactNode;
  className?: string;
  href?: string;
  linkLabel?: string;
  subtitle?: ReactNode;
  title: string;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-white p-4 lg:gap-2.5 lg:p-3 2xl:gap-3 2xl:p-5 ${className}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold text-foreground 2xl:text-[19px]">
          {title}
          {subtitle ? (
            <span className="ml-2 text-sm font-normal text-muted-foreground max-sm:ml-0 max-sm:block">
              {subtitle}
            </span>
          ) : null}
        </h2>
        {href && linkLabel ? (
          <Link
            className="shrink-0 text-sm font-medium text-primary hover:underline"
            href={href as Route}
          >
            {linkLabel} ›
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function DashboardMetric({
  className = "",
  emphasis = false,
  label,
  unit,
  value,
}: {
  className?: string;
  emphasis?: boolean;
  label: string;
  unit?: string;
  value: string;
}) {
  return (
    <div
      className={`min-w-0 rounded-lg px-3 py-2 2xl:px-4 2xl:py-3 ${emphasis ? "bg-[#fff6f6]" : "bg-[#f8faf8]"} ${className}`}
    >
      <p className="truncate text-[13px] text-muted-foreground 2xl:text-sm">
        {label}
      </p>
      <p
        className={`mt-0.5 truncate text-[21px] font-bold 2xl:text-[26px] ${emphasis ? "text-[#b42318]" : "text-foreground"}`}
      >
        {value}
        {unit ? (
          <span className="ml-1 text-[13px] font-normal text-muted-foreground 2xl:text-sm">
            {unit}
          </span>
        ) : null}
      </p>
    </div>
  );
}
