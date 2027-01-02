"use client";

import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import { CalendarDays, ChevronRight } from "lucide-react";
import { useOptionalRuntimeContext } from "@/shared/runtime/RuntimeContext";

type PageHeaderProps = {
  title: string;
  description: string;
  breadcrumbs?: string[];
  className?: string;
  collapsed?: boolean;
  compactSubNavigation?: {
    href: string;
    label: string;
    active: boolean;
  }[];
  /** Header controls shown before the business date, e.g. the notification bell. */
  actions?: ReactNode;
  temperatureLabel?: string;
};

export function PageHeader({
  title,
  description: _description,
  breadcrumbs = [title],
  className = "",
  collapsed: _collapsed = false,
  compactSubNavigation,
  actions,
  // Kept for the disabled temperature widget (see TODO below).
  temperatureLabel: _temperatureLabel = "24째C",
}: PageHeaderProps) {
  const businessContext = useOptionalRuntimeContext();
  const todayLabel = businessContext
    ? formatBusinessDateLabel(businessContext.businessDate)
    : "";

  return (
    <header
      className={`border-b border-border bg-white transition-[margin-left] duration-200 ease-out ${className}`}
    >
      <div className="flex min-h-6 items-center justify-between gap-4 px-4 transition-[min-height,padding] duration-200 ease-out md:px-5">
        <div className="flex min-w-0 items-end gap-2">
          <h1
            aria-label={
              compactSubNavigation
                ? `${title} > ${compactSubNavigation
                    .map((item) => item.label)
                    .join(" · ")}`
                : breadcrumbs.join(" > ")
            }
            className="flex min-w-0 items-center gap-1 text-xs text-foreground"
          >
            {compactSubNavigation ? (
              <>
                <span className="shrink-0 text-muted-foreground">{title}</span>
                <ChevronRight
                  className="h-3 w-3 shrink-0 text-border-strong"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span className="flex min-w-0 items-center gap-1 overflow-hidden">
                  {compactSubNavigation.map((item, index) => (
                    <span
                      className="flex min-w-0 items-center gap-1"
                      key={item.href}
                    >
                      {index > 0 ? (
                        <span className="shrink-0 text-border-strong">·</span>
                      ) : null}
                      <Link
                        href={item.href as Route}
                        className={`inline-flex !h-[15px] !min-h-0 items-center truncate leading-[15px] hover:text-primary-strong ${
                          item.active
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </span>
                  ))}
                </span>
              </>
            ) : (
              breadcrumbs.map((item, index) => (
                <span className="flex min-w-0 items-center gap-1" key={item}>
                  {index > 0 ? (
                    <ChevronRight
                      className="h-3 w-3 shrink-0 text-border-strong"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span
                    className={`truncate ${
                      index === breadcrumbs.length - 1
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {item}
                  </span>
                </span>
              ))
            )}
          </h1>

          {/*
            Deprecated: 넓은 페이지 헤더는 더 이상 사용하지 않는다.
            <h1 className="truncate text-xl font-bold text-foreground transition-[font-size,line-height] duration-200 ease-out">
              {title}
            </h1>
            <p className="max-h-5 max-w-[40rem] translate-y-0 truncate text-sm text-muted-foreground opacity-100 transition-[max-width,max-height,opacity,transform] duration-200 ease-out">
              {_description}
            </p>
          */}
        </div>

        <div className="flex shrink-0 items-center gap-3 text-xs text-foreground-subtle">
          {actions ? (
            <>
              {actions}
              <span className="hidden h-6 w-px bg-border sm:block" />
            </>
          ) : null}

          <div className="hidden items-center gap-2 sm:flex">
            <CalendarDays
              className="h-[1.25em] w-[1.25em] shrink-0"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span>{todayLabel}</span>
          </div>

          {/* <span className="hidden h-6 w-px bg-border md:block" />

          <div className="hidden items-center gap-2 md:flex">
            <CloudSun
              className="h-6 w-6 text-info"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span className="font-semibold text-foreground-subtle">
              {temperatureLabel}
            </span>
          </div> TODO: 온실 내부 온도 연동 전 비활성화*/}
        </div>
      </div>

      {/*
        Deprecated: 넓은 헤더 하단 영역은 더 이상 사용하지 않는다.
        {children ? (
          <div className="border-t border-border-subtle px-4 md:px-5">
            {children}
          </div>
        ) : null}
      */}
    </header>
  );
}

function formatBusinessDateLabel(businessDate: string) {
  // businessDate is already the farm-local calendar day; format it as UTC so
  // the device time zone cannot shift it.
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).format(new Date(`${businessDate}T00:00:00Z`));
}
