"use client";

import type { Route } from "next";
import Link from "next/link";
import { InlineError } from "@/shared/ui/InlineError";
import {
  DetailActionButton,
  DetailCard,
  DetailEmpty,
  DetailField,
  DetailFields,
  DetailHeader,
  DetailStats,
} from "@/shared/ui/DetailCard";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { cn } from "@/shared/lib/cn";
import {
  describeNotification,
  describeTargets,
  formatOccurredAt,
  notificationLayout,
  notificationListHref,
  sortTargets,
  TARGET_STATE_BADGE,
  targetFigures,
  type NotificationTargetRow,
} from "../lib/notificationView";
import type { NotificationTargetColumn } from "../model/renderers";
import type { NotificationItem } from "../model/types";
import {
  useNotification,
  useNotificationTargets,
} from "../model/useNotifications";
import { useNotificationRenderers } from "./NotificationRenderersProvider";

/** The picked notification beside the list: its counts, and what it is about as it stands now. */
export function NotificationPanel({
  id,
  listed,
  timeZone,
}: {
  id: number;
  /** The notification as the list has it; null when it is on another page. */
  listed: NotificationItem | null;
  timeZone: string;
}) {
  const query = useNotification(id, listed === null);
  const item = listed ?? query.data;
  if (item) return <Panel item={item} timeZone={timeZone} />;
  return (
    <DetailEmpty>
      {query.isError
        ? "알림을 찾을 수 없습니다. 이미 정리된 알림일 수 있습니다."
        : "불러오는 중…"}
    </DetailEmpty>
  );
}

function Panel({
  item,
  timeZone,
}: {
  item: NotificationItem;
  timeZone: string;
}) {
  const renderers = useNotificationRenderers();
  const targets = useNotificationTargets(item.id);
  const view = describeNotification(item, renderers);
  const { openLabel, summary, targetColumns, targetName } = notificationLayout(
    item,
    renderers,
  );
  const rows = targets.data
    ? sortTargets(describeTargets(item.type, targets.data, renderers))
    : [];
  const figures =
    summary?.figures ??
    (rows.length > 0 ? targetFigures(targetName, rows) : []);
  const left = figures.find((figure) => figure.leftToDo && figure.value > 0);
  // Several targets: each row opens its own, the button the screen listing them.
  const href =
    item.targetCount > 1 ? notificationListHref(item, renderers) : view.href;

  return (
    <DetailCard label="알림 상세">
      <DetailHeader
        meta={[
          "알림",
          formatOccurredAt(item.lastOccurredAt, timeZone, { year: true }),
        ]}
        title={view.title}
        status={
          left ? (
            <StatusBadge tone="orange">
              {left.label} {left.value.toLocaleString("ko-KR")}
              {left.unit}
            </StatusBadge>
          ) : null
        }
        primaryAction={
          href ? (
            <DetailActionButton
              href={href}
              tone={item.targetCount <= 1 && left ? "primary" : "default"}
            >
              {item.targetCount > 1 ? "목록에서 보기" : openLabel}
            </DetailActionButton>
          ) : null
        }
        summary={
          figures.length > 0 ? (
            <DetailStats
              items={figures.map(({ label, leftToDo, unit, value }) => ({
                label,
                unit,
                value: value.toLocaleString("ko-KR"),
                emphasis: leftToDo && value > 0 ? "warning" : "default",
              }))}
            />
          ) : null
        }
      />
      {summary ? (
        <div>
          <DetailFields>
            {summary.fields.map((field) => (
              <DetailField
                key={field.label}
                label={field.label}
                value={field.value}
              />
            ))}
          </DetailFields>
          {summary.note ? <Note>{summary.note}</Note> : null}
        </div>
      ) : (
        <section aria-label={targetName}>
          <h3 className="flex min-h-11.25 items-center gap-1 px-(--pane-x) text-sm font-semibold">
            {targetName}
            {targets.data ? (
              <span className="font-normal">
                {rows.length.toLocaleString("ko-KR")}건
              </span>
            ) : null}
          </h3>
          {targets.isPending ? (
            <Note>불러오는 중…</Note>
          ) : targets.isError ? (
            <InlineError className="mx-(--pane-x)">
              대상을 불러오지 못했습니다.
            </InlineError>
          ) : rows.length === 0 ? (
            <Note>기록된 대상이 없습니다.</Note>
          ) : (
            <TargetTable
              columns={targetColumns}
              name={targetName}
              rows={rows}
            />
          )}
          {item.targetsTruncated ? (
            <Note>
              대상이 많아 처음 {item.targetCount.toLocaleString("ko-KR")}건만
              기록했습니다. 나머지는 목록에서 확인해 주세요.
            </Note>
          ) : null}
        </section>
      )}
    </DetailCard>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-(--pane-x) py-2 text-sm text-muted-foreground">
      {children}
    </p>
  );
}

const headClass =
  "h-7.5 border-b border-border-subtle px-2 text-meta font-normal whitespace-nowrap text-muted-foreground";
const cellClass =
  "h-9 max-w-40 truncate border-b border-border-subtle px-2 py-1 whitespace-nowrap";
/** Takes the width the other columns leave; those are as wide as their values. */
const restClass = "w-full max-w-0 min-w-28";

/** Types without columns of their own put what they know of a target in one. */
const PLAIN_COLUMN = "내용";

function TargetTable({
  columns,
  name,
  rows,
}: {
  columns: NotificationTargetColumn[];
  name: string;
  rows: NotificationTargetRow[];
}) {
  const plain = columns.length === 0;
  const columnClass = (column: NotificationTargetColumn) =>
    cn(
      column.align === "right" && "text-right",
      column.showFrom === "medium" && "hidden @lg:table-cell",
      column.showFrom === "wide" && "hidden @2xl:table-cell",
    );
  return (
    <div className="overflow-x-auto px-(--pane-x)">
      <table className="w-full border-separate border-spacing-0 text-left text-sm tabular-nums">
        <thead>
          <tr>
            <th
              scope="col"
              className={cn(headClass, "min-w-10 pl-0 text-right")}
            >
              No.
            </th>
            <th scope="col" className={headClass}>
              {name}
            </th>
            {plain ? (
              <th scope="col" className={headClass}>
                {PLAIN_COLUMN}
              </th>
            ) : null}
            {columns.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={cn(headClass, columnClass(column))}
              >
                {column.label}
              </th>
            ))}
            <th scope="col" className={cn(headClass, "min-w-16")}>
              상태
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const badge = TARGET_STATE_BADGE[row.state];
            return (
              <tr key={row.key}>
                <td
                  className={cn(
                    cellClass,
                    "pl-0 text-right text-muted-foreground",
                  )}
                >
                  {index + 1}
                </td>
                <td className={cn(cellClass, restClass)} title={row.label}>
                  <TargetName href={row.href}>{row.label}</TargetName>
                </td>
                {plain ? (
                  <td
                    className={cn(cellClass, restClass)}
                    title={row.details.join(" · ")}
                  >
                    {row.details.join(" · ")}
                  </td>
                ) : null}
                {columns.map((column) => {
                  const value = column.value(row.facts);
                  return (
                    <td
                      key={column.label}
                      className={cn(cellClass, columnClass(column))}
                      title={value}
                    >
                      {value ?? "-"}
                    </td>
                  );
                })}
                <td className={cellClass}>
                  {badge ? (
                    <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                  ) : (
                    "-"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TargetName({
  children,
  href,
}: {
  children: string;
  href: Route | null;
}) {
  if (!href) return <span className="text-muted-foreground">{children}</span>;
  return (
    <Link
      className="font-semibold text-primary-strong underline decoration-primary/40 underline-offset-3 hover:decoration-current"
      href={href}
    >
      {children}
    </Link>
  );
}
