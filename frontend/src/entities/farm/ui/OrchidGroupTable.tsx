"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { ORCHID_STATUS_TONES } from "@/entities/farm/orchidBlock";
import type { OrchidGroup } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import { StatusBadge } from "@/shared/ui/StatusBadge";

type OrchidGroupRow = Pick<
  OrchidGroup,
  | "id"
  | "varietyName"
  | "quantity"
  | "status"
  | "statusCategory"
  | "houseNumber"
  | "physicalBedNumber"
  | "bedZoneName"
> &
  Partial<Pick<OrchidGroup, "potSize" | "ageYear">>;

/**
 * The list beside a plan of beds or the farm map: narrow, many rows, and coloured like the block
 * on the plan that it stands for. Lists with sorting and pages use `DataTable`.
 */
export function OrchidGroupTable<T extends OrchidGroupRow>({
  label,
  groups,
  detail,
  selectedIds,
  scrollToId = null,
  empty,
  onSelect,
}: {
  label: string;
  groups: T[];
  /** What the fourth column tells: the size and age, or where the group is (in its house). */
  detail: "SPEC" | "PLACE" | "PLACE_IN_HOUSE";
  selectedIds: ReadonlySet<number>;
  /** Kept in view: the group that was picked on the plan. */
  scrollToId?: number | null;
  /** Shown instead of the table when there are no groups. */
  empty: ReactNode;
  onSelect: (group: T) => void;
}) {
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const groupIds = groups.map((group) => group.id).join(",");

  useEffect(() => {
    if (scrollToId == null) return;
    bodyRef.current
      ?.querySelector(`[data-orchid-group-id="${scrollToId}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [groupIds, scrollToId]);

  if (groups.length === 0)
    return (
      <div className="min-h-0 flex-1 px-4 py-8 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );

  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto">
      <table
        aria-label={label}
        className="w-full table-fixed border-separate border-spacing-0 text-left text-sm tabular-nums"
      >
        <colgroup>
          <col className="w-11 @max-[22rem]:hidden" />
          <col />
          <col className="w-17" />
          <col className={detail === "PLACE" ? "w-32" : "w-24"} />
          <col className="w-16" />
        </colgroup>
        <thead className="sticky top-0 z-1 bg-white text-meta text-muted-foreground">
          <tr className="h-7.5">
            <HeadCell className="pl-4 @max-[22rem]:hidden">No.</HeadCell>
            <HeadCell className="@max-[22rem]:pl-4">품종</HeadCell>
            <HeadCell className="text-right">수량</HeadCell>
            <HeadCell className="pl-3">
              {detail === "SPEC" ? "규격" : "위치"}
            </HeadCell>
            <HeadCell>상태</HeadCell>
          </tr>
        </thead>
        <tbody ref={bodyRef}>
          {groups.map((group, index) => {
            const selected = selectedIds.has(group.id);
            const place = `${group.physicalBedNumber}다이 ${group.bedZoneName}`;
            const detailText =
              detail === "PLACE"
                ? `${group.houseNumber}동 ${place}`
                : detail === "PLACE_IN_HOUSE"
                  ? place
                  : [
                      group.potSize,
                      group.ageYear ? `${group.ageYear}년생` : null,
                    ]
                      .filter(Boolean)
                      .join(" ") || "-";
            return (
              <tr
                key={group.id}
                data-orchid-group-id={group.id}
                data-selected={selected || undefined}
                aria-current={selected || undefined}
                tabIndex={0}
                className={cn(
                  "h-9 cursor-pointer scroll-mt-7.5 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                  selected ? "bg-map-selected-soft" : "hover:bg-panel",
                )}
                onClick={() => onSelect(group)}
                onKeyDown={(event: KeyboardEvent) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  onSelect(group);
                }}
              >
                <Cell className="pl-4 text-muted-foreground @max-[22rem]:hidden">
                  {index + 1}
                </Cell>
                <Cell
                  className="font-semibold text-foreground @max-[22rem]:pl-4"
                  title={group.varietyName}
                >
                  {group.varietyName}
                </Cell>
                <Cell className="text-right">
                  {group.quantity.toLocaleString("ko-KR")}분
                </Cell>
                <Cell className="pl-3" title={detailText}>
                  {detailText}
                </Cell>
                <Cell>
                  <StatusBadge
                    tone={ORCHID_STATUS_TONES[group.statusCategory]}
                    size="compact"
                    className={cn(
                      ORCHID_STATUS_TONES[group.statusCategory] === "gray"
                        ? "lg:text-sm"
                        : "lg:px-1.5 lg:py-0.5",
                    )}
                  >
                    {group.status}
                  </StatusBadge>
                </Cell>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function HeadCell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "truncate border-b border-border px-1 font-normal",
        className,
      )}
    >
      {children}
    </th>
  );
}

function Cell({
  children,
  className,
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <td
      title={title}
      className={cn("truncate border-b border-border-subtle px-1", className)}
    >
      {children}
    </td>
  );
}
