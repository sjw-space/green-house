"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { COMMON_ROUTES } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { useOptionalRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { InlineError } from "@/shared/ui/InlineError";
import { PhoneSection } from "@/shared/ui/PhoneSection";
import { PhoneBack } from "@/shared/ui/PhoneTopBar";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import {
  countTargetStates,
  describeNotification,
  describeTargets,
  formatOccurredAt,
  NOTIFICATION_TONE_BADGE,
  notificationLayout,
  notificationListHref,
  sortTargets,
  TARGET_STATE_BADGE,
  type NotificationTargetRow,
} from "../../lib/notificationView";
import type { NotificationTargetState } from "../../model/types";
import {
  useNotification,
  useNotificationTargets,
} from "../../model/useNotifications";
import { useNotificationRenderers } from "../NotificationRenderersProvider";

const DEFAULT_TIME_ZONE = "Asia/Seoul";

/**
 * What a notification with several targets is about: each target with where it stands now, so
 * the ones handled since show as handled. Each row opens its target.
 */
export function MobileNotificationDetail({ id }: { id: number }) {
  const renderers = useNotificationRenderers();
  const timeZone = useOptionalRuntimeContext()?.timeZone ?? DEFAULT_TIME_ZONE;
  const notification = useNotification(id);
  const targets = useNotificationTargets(id);

  const back = (title?: string) => (
    <PhoneBack label="알림" title={title} href={COMMON_ROUTES.notifications} />
  );

  if (notification.isError)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        {back()}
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
      <p className="p-6 text-base text-muted-foreground">
        {back()}
        알림을 불러오는 중…
      </p>
    );

  const item = notification.data;
  const view = describeNotification(item, renderers);
  const listHref = notificationListHref(item, renderers);
  // What is left to handle comes first; the server keeps the recorded order within each state.
  const rows = targets.data
    ? sortTargets(describeTargets(item.type, targets.data, renderers))
    : [];
  const counts = countTargetStates(rows);
  const { targetName } = notificationLayout(item, renderers);
  const badge = NOTIFICATION_TONE_BADGE[view.tone];

  return (
    <main data-flush className="bg-white">
      {back(view.title)}
      <header className="px-3 py-2.5">
        <p className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
          <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
          {formatOccurredAt(item.lastOccurredAt, timeZone)}
        </p>
        {view.detail ? (
          <p className="mt-1 text-base break-keep">{view.detail}</p>
        ) : null}
      </header>
      <PhoneSection
        label="알림 대상"
        {...targetSummary(targetName, targets.data ? counts : null)}
        action={
          listHref ? (
            <Link
              href={listHref}
              className="inline-flex h-11 shrink-0 items-center gap-0.5 text-[0.9375rem] text-primary-strong"
            >
              목록에서 보기
              <ChevronRight className="size-4.5" aria-hidden="true" />
            </Link>
          ) : null
        }
      >
        {targets.isPending ? (
          <Note>불러오는 중…</Note>
        ) : targets.isError ? (
          <InlineError className="m-3">대상을 불러오지 못했습니다.</InlineError>
        ) : rows.length === 0 ? (
          <Note>기록된 대상이 없습니다.</Note>
        ) : (
          <ol>
            {rows.map((row, index) => (
              <TargetRow key={row.key} index={index} row={row} />
            ))}
          </ol>
        )}
        {item.targetsTruncated ? (
          <Note>
            대상이 많아 처음 {item.targetCount.toLocaleString("ko-KR")}건만
            기록했습니다. 나머지는 목록에서 확인해 주세요.
          </Note>
        ) : null}
      </PhoneSection>
    </main>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="px-3 py-3 text-sm break-keep text-muted-foreground">
      {children}
    </p>
  );
}

/** What is left leads; what is done follows, quieter. */
function targetSummary(
  targetName: string,
  counts: Record<NotificationTargetState, number> | null,
): { title: string; note?: string } {
  if (!counts) return { title: targetName };
  const gone = counts.GONE > 0 ? `없어짐 ${counts.GONE}건` : null;
  const done = counts.CLOSED > 0 ? `처리됨 ${counts.CLOSED}건` : null;
  const plain = counts.NONE > 0 ? `${counts.NONE}건` : null;
  const join = (...parts: (string | null)[]) =>
    parts.filter(Boolean).join(" · ") || undefined;
  if (counts.OPEN > 0)
    return { title: `남음 ${counts.OPEN}건`, note: join(done, gone, plain) };
  if (counts.CLOSED > 0)
    return { title: "모두 처리됨", note: join(done, gone, plain) };
  return { title: targetName, note: join(plain, gone) };
}

function TargetRow({
  index,
  row,
}: {
  index: number;
  row: NotificationTargetRow;
}) {
  const badge = TARGET_STATE_BADGE[row.state];
  const done = row.state === "CLOSED" || row.state === "GONE";
  const content = (
    <>
      <span
        aria-hidden="true"
        className="w-5.5 shrink-0 text-right text-sm leading-6 text-muted-foreground tabular-nums"
      >
        {index + 1}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "line-clamp-2 text-base",
            done ? "text-muted-foreground" : "font-semibold",
          )}
        >
          {row.label}
        </span>
        {row.details.length > 0 ? (
          // Lines break between the details; one longer than the row breaks inside.
          <span className="flex flex-wrap gap-x-1 text-sm text-muted-foreground tabular-nums">
            {row.details.map((part, at) => (
              <span key={at} className="min-w-0">
                {part}
                {at < row.details.length - 1 ? " ·" : null}
              </span>
            ))}
          </span>
        ) : null}
      </span>
      {badge ? (
        <StatusBadge tone={done ? "gray" : badge.tone} className="mt-0.5">
          {badge.label}
        </StatusBadge>
      ) : null}
      {row.href ? (
        <ChevronRight
          className="mt-0.5 -mr-1 size-5 shrink-0 text-foreground-subtle"
          aria-hidden="true"
        />
      ) : null}
    </>
  );
  const rowClass = "flex min-h-14 w-full items-start gap-2 px-3 py-2.5";
  return (
    <li className="border-b border-border-subtle">
      {row.href ? (
        <Link href={row.href} className={cn(rowClass, "active:bg-panel")}>
          {content}
        </Link>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
    </li>
  );
}
