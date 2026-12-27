"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { COMMON_ROUTES } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { useOptionalRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { InlineError } from "@/shared/ui/InlineError";
import { StatusBadge, type StatusBadgeTone } from "@/shared/ui/StatusBadge";
import {
  countTargetStates,
  describeNotification,
  describeTargets,
  formatOccurredAt,
  notificationListHref,
  type NotificationTargetRow,
} from "../lib/notificationView";
import type { NotificationTargetState } from "../model/types";
import {
  useNotification,
  useNotificationTargets,
} from "../model/useNotifications";
import { useNotificationRenderers } from "./NotificationRenderersProvider";

const DEFAULT_TIME_ZONE = "Asia/Seoul";

/** Targets without anything to handle (NONE) carry no badge. */
const STATE_BADGE: Partial<
  Record<NotificationTargetState, { label: string; tone: StatusBadgeTone }>
> = {
  OPEN: { label: "남음", tone: "orange" },
  CLOSED: { label: "처리됨", tone: "green" },
  GONE: { label: "없어짐", tone: "gray" },
};

const STATE_ORDER: Record<NotificationTargetState, number> = {
  OPEN: 0,
  NONE: 1,
  CLOSED: 2,
  GONE: 3,
};

/**
 * What a notification with several targets is about: each target with where it stands now, so
 * the ones handled since show as handled. Each row opens its target.
 */
export function NotificationDetailPage({ id }: { id: number }) {
  const renderers = useNotificationRenderers();
  const timeZone = useOptionalRuntimeContext()?.timeZone ?? DEFAULT_TIME_ZONE;
  const notification = useNotification(id);
  const targets = useNotificationTargets(id);

  if (notification.isError)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <InlineError>
          알림을 찾을 수 없습니다. 이미 정리된 알림일 수 있습니다.
        </InlineError>
        <Link
          className="text-base font-medium text-accent-foreground underline"
          href={COMMON_ROUTES.home}
        >
          대시보드로 가기
        </Link>
      </div>
    );

  if (notification.isPending)
    return (
      <p className="p-6 text-base text-muted-foreground">알림을 불러오는 중…</p>
    );

  const item = notification.data;
  const view = describeNotification(item, renderers);
  const listHref = notificationListHref(item, renderers);
  // What is left to handle comes first; the server keeps the recorded order within each state.
  const rows = targets.data
    ? describeTargets(item.type, targets.data, renderers).sort(
        (a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state],
      )
    : [];
  const counts = countTargetStates(rows);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-1 md:p-6">
      <Link
        href={COMMON_ROUTES.notifications}
        className="-mb-2 flex h-11 w-fit items-center gap-0.5 rounded-md pr-2 text-sm font-medium text-foreground-subtle hover:bg-muted lg:hidden"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        알림
      </Link>
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">
          알림 · {formatOccurredAt(item.lastOccurredAt, timeZone)}
        </p>
        <h1 className="text-xl font-bold">{view.title}</h1>
        {view.detail ? (
          <p className="text-base text-[#4f5d55]">{view.detail}</p>
        ) : null}
      </header>

      <section
        aria-label="알림 대상"
        className="rounded-md border border-border bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
          <p className="text-base font-semibold">
            {targets.data ? <TargetSummary counts={counts} /> : "대상"}
          </p>
          {listHref ? (
            <Link
              href={listHref}
              className="text-sm font-medium text-accent-foreground hover:underline"
            >
              목록에서 보기
            </Link>
          ) : null}
        </div>

        {targets.isPending ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            불러오는 중…
          </p>
        ) : targets.isError ? (
          <InlineError className="m-4">대상을 불러오지 못했습니다.</InlineError>
        ) : rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            기록된 대상이 없습니다.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {rows.map((row) => (
              <TargetRow key={row.key} row={row} />
            ))}
          </ul>
        )}

        {item.targetsTruncated ? (
          <p className="border-t border-border-subtle px-4 py-2 text-sm text-muted-foreground">
            대상이 많아 처음 {item.targetCount.toLocaleString("ko-KR")}건만
            기록했습니다. 나머지는 목록에서 확인해 주세요.
          </p>
        ) : null}
      </section>
    </div>
  );
}

function TargetSummary({
  counts,
}: {
  counts: Record<NotificationTargetState, number>;
}) {
  const parts = [
    counts.OPEN > 0 ? `남음 ${counts.OPEN}건` : null,
    counts.CLOSED > 0 ? `처리됨 ${counts.CLOSED}건` : null,
    counts.GONE > 0 ? `없어짐 ${counts.GONE}건` : null,
    counts.NONE > 0 ? `${counts.NONE}건` : null,
  ].filter(Boolean);
  if (counts.OPEN === 0 && counts.CLOSED > 0)
    return (
      <span className="text-success">모두 처리됨 · {parts.join(" · ")}</span>
    );
  return <span>{parts.join(" · ") || "대상"}</span>;
}

function TargetRow({ row }: { row: NotificationTargetRow }) {
  const badge = STATE_BADGE[row.state];
  const done = row.state === "CLOSED" || row.state === "GONE";
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "line-clamp-2 text-base",
            done ? "font-medium text-muted-foreground" : "font-semibold",
          )}
        >
          {row.label}
        </span>
        {row.details.length > 0 ? (
          // Lines break between the details; one longer than the row breaks inside.
          <span className="mt-0.5 flex flex-wrap gap-x-1.5 text-sm text-[#4f5d55]">
            {row.details.map((part, index) => (
              <span key={index} className="flex min-w-0">
                <span className="min-w-0">{part}</span>
                {index < row.details.length - 1 ? (
                  <span aria-hidden="true" className="ml-1.5">
                    ·
                  </span>
                ) : null}
              </span>
            ))}
          </span>
        ) : null}
      </span>
      {badge ? (
        <StatusBadge tone={badge.tone} shape="pill">
          {badge.label}
        </StatusBadge>
      ) : null}
      {row.href ? (
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      ) : null}
    </>
  );
  const rowClass = "flex w-full items-center gap-3 px-4 py-3";
  return (
    <li>
      {row.href ? (
        <Link href={row.href} className={cn(rowClass, "hover:bg-muted")}>
          {content}
        </Link>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
    </li>
  );
}
