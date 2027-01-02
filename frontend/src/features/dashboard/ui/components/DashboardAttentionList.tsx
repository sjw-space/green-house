import type { Route } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { StatusBadge, type StatusBadgeTone } from "@/shared/ui/StatusBadge";
import { ATTENTION_HREF, ATTENTION_SCREEN } from "../../lib/dashboardLinks";
import {
  attentionDetail,
  describeAttention,
  formatCount,
} from "../../lib/dashboardView";
import type { DashboardOverview, DashboardTone } from "../../model/types";

export const ATTENTION_BADGE_TONE: Record<DashboardTone, StatusBadgeTone> = {
  critical: "red",
  warning: "orange",
  info: "blue",
  muted: "gray",
};

export const ATTENTION_COUNT_TONE: Record<DashboardTone, string> = {
  critical: "font-semibold text-destructive",
  warning: "font-semibold text-warning",
  info: "font-semibold text-info",
  muted: "",
};

export function DashboardAttentionList({
  overview,
}: {
  overview: DashboardOverview;
}) {
  return (
    <section className="shrink-0">
      <h2 className="flex min-h-11.25 items-center px-5 text-[0.9375rem] font-semibold">
        오늘 확인 필요
      </h2>
      <ul className="px-5">
        {overview.attention.map((item) => {
          const view = describeAttention(item);
          const nothing = view.tone === "muted";
          const detail = attentionDetail(item, overview);
          return (
            <li key={item.type} className="border-t border-border-subtle">
              <Link
                className={cn(
                  "grid min-h-13 grid-cols-[3.25rem_10rem_4.75rem_minmax(0,1fr)_auto] items-center text-sm whitespace-nowrap hover:bg-panel xl:grid-cols-[3.5rem_11.875rem_5.625rem_minmax(0,1fr)_auto]",
                  nothing && "text-muted-foreground",
                )}
                href={ATTENTION_HREF[item.type] as Route}
              >
                <span>
                  <StatusBadge tone={ATTENTION_BADGE_TONE[view.tone]}>
                    {view.badge}
                  </StatusBadge>
                </span>
                <span className={cn("text-base", !nothing && "font-semibold")}>
                  {view.label}
                </span>
                <span
                  className={cn(
                    "pr-4 text-right text-[1.375rem] leading-7 tabular-nums xl:pr-6",
                    ATTENTION_COUNT_TONE[view.tone],
                  )}
                >
                  {formatCount(item.count)}
                  <span className="ml-0.5 text-sm font-normal text-muted-foreground">
                    {view.unit}
                  </span>
                </span>
                <span className="pr-3 leading-5 break-keep whitespace-normal text-muted-foreground">
                  {detail}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5",
                    !nothing && "text-primary-strong",
                  )}
                >
                  {ATTENTION_SCREEN[item.type]}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
