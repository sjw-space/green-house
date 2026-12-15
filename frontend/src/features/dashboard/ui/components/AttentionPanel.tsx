import Link from "next/link";
import type { Route } from "next";
import { ATTENTION_HREF } from "../../lib/dashboardLinks";
import {
  ATTENTION_CARD_CLASS,
  BADGE_CLASS,
  COUNT_CLASS,
  describeAttention,
  formatCount,
} from "../../lib/dashboardView";
import type { DashboardAttention } from "../../model/types";
import { DashboardPanel } from "./DashboardPanel";

export function AttentionPanel({ items }: { items: DashboardAttention[] }) {
  return (
    <DashboardPanel title="오늘 확인 필요">
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 2xl:gap-3">
        {items.map((item) => {
          const view = describeAttention(item);
          return (
            <li key={item.type}>
              <Link
                aria-label={`${view.label} ${item.count}${view.unit}`}
                className={`flex min-h-13 items-center gap-2.5 rounded-[10px] border px-3.5 transition-colors hover:brightness-[0.98] 2xl:min-h-16 ${ATTENTION_CARD_CLASS[view.tone]}`}
                href={ATTENTION_HREF[item.type] as Route}
              >
                <span
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-xs font-bold ${BADGE_CLASS[view.tone]}`}
                >
                  {view.badge}
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">
                  {view.label}
                </span>
                <span
                  className={`text-[22px] font-bold 2xl:text-[26px] ${COUNT_CLASS[view.tone]}`}
                >
                  {formatCount(item.count)}
                </span>
                <span className="text-[13px] text-muted-foreground">
                  {view.unit}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </DashboardPanel>
  );
}
