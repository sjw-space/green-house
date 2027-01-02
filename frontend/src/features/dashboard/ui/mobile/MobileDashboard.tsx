import type { Route } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import {
  operationStatusLabel,
  operationStatusTone,
} from "@/features/work-record";
import { cn } from "@/shared/lib/cn";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { PhoneSection, phoneFigureClass } from "@/shared/ui/PhoneSection";
import { PhoneTopBar } from "@/shared/ui/PhoneTopBar";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import {
  ATTENTION_HREF,
  DASHBOARD_HREF,
  houseHref,
} from "../../lib/dashboardLinks";
import {
  attentionDetail,
  businessDayLabel,
  describeAttention,
  formatCount,
  shortDate,
} from "../../lib/dashboardView";
import type {
  DashboardFarm,
  DashboardHouse,
  DashboardOverview,
  DashboardWork,
} from "../../model/types";
import {
  ATTENTION_BADGE_TONE,
  ATTENTION_COUNT_TONE,
} from "../components/DashboardAttentionList";

/** Phones and upright tablets: what is left to do first, then how the farm stands. */
export function MobileDashboard({ overview }: { overview: DashboardOverview }) {
  return (
    <main data-flush className="bg-white">
      <PhoneTopBar count={businessDayLabel(overview.businessDate)} />
      <PhoneSection title="오늘 확인 필요">
        <ul>
          {overview.attention.map((item) => {
            const view = describeAttention(item);
            const nothing = view.tone === "muted";
            const detail = attentionDetail(item, overview);
            return (
              <li key={item.type} className="border-b border-border-subtle">
                <Link
                  aria-label={`${view.label} ${item.count}${view.unit}`}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 active:bg-panel",
                    nothing ? "min-h-12 text-muted-foreground" : "min-h-15",
                  )}
                  href={ATTENTION_HREF[item.type] as Route}
                >
                  <span className="w-10 shrink-0 text-center">
                    <StatusBadge tone={ATTENTION_BADGE_TONE[view.tone]}>
                      {view.badge}
                    </StatusBadge>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block truncate text-base leading-5.5",
                        !nothing && "font-semibold",
                      )}
                    >
                      {view.label}
                    </span>
                    {detail ? (
                      <span className="block truncate text-sm text-muted-foreground">
                        {detail}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 text-xl tabular-nums",
                      ATTENTION_COUNT_TONE[view.tone],
                    )}
                  >
                    {formatCount(item.count)}
                    <span className="text-sm font-normal text-muted-foreground">
                      {view.unit}
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="-mr-1 size-5 shrink-0 text-foreground-subtle"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </PhoneSection>
      <WorkSection work={overview.work} />
      <PhoneSection
        title="판매·경매"
        note={`${Number(overview.businessDate.slice(5, 7))}월`}
        action={
          <ScreenLink href={DASHBOARD_HREF.salesSlips}>판매 전표</ScreenLink>
        }
      >
        <dl>
          <Figure label="이번 달 판매 금액" unit="원">
            {formatCount(overview.sales.salesAmount)}
          </Figure>
          <Figure label="이번 달 완료 전표" unit="건">
            {formatCount(overview.sales.completedSlipCount)}
          </Figure>
          <Figure
            label="미입금 전체"
            note={`${formatCount(overview.sales.unpaidAmount)}원`}
            unit="건"
          >
            {formatCount(overview.sales.unpaidSlipCount)}
          </Figure>
          <Figure
            label={
              <Link
                className="flex min-h-11 items-center gap-0.5"
                href={DASHBOARD_HREF.auctionWaiting as Route}
              >
                경매 결과 대기
                <ChevronRight
                  aria-hidden="true"
                  className="size-4.5 text-muted-foreground"
                />
              </Link>
            }
            unit="분"
            left={overview.auction.waitingQuantity > 0}
          >
            {formatCount(overview.auction.waitingQuantity)}
          </Figure>
        </dl>
      </PhoneSection>
      <FarmSection farm={overview.farm} houses={overview.houses} />
    </main>
  );
}

function ScreenLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      className="inline-flex h-11 shrink-0 items-center gap-0.5 text-[0.9375rem] text-primary-strong"
      href={href as Route}
    >
      {children}
      <ChevronRight className="size-4.5" aria-hidden="true" />
    </Link>
  );
}

function Figure({
  label,
  note,
  unit,
  left = false,
  children,
}: {
  label: ReactNode;
  note?: string;
  unit: string;
  /** It counts what is left to do. */
  left?: boolean;
  children: string;
}) {
  return (
    <div className={phoneFigureClass}>
      <dt>{label}</dt>
      <dd className={cn("text-right tabular-nums", left && "text-info")}>
        {note ? (
          <span className="mr-1.5 text-sm text-muted-foreground">{note}</span>
        ) : null}
        <strong className="text-base font-semibold whitespace-nowrap">
          {children}
          {unit}
        </strong>
      </dd>
    </div>
  );
}

function WorkSection({ work }: { work: DashboardWork }) {
  return (
    <PhoneSection
      title="작업"
      note={
        work.latestCompletedWorkDate
          ? `최근 완료 ${shortDate(work.latestCompletedWorkDate)}`
          : null
      }
      action={
        <ScreenLink href={DASHBOARD_HREF.workRecords}>작업 관리</ScreenLink>
      }
    >
      {work.recentOperations.length === 0 ? (
        <p className="px-3 py-6 text-center text-[0.9375rem] text-muted-foreground">
          등록된 작업이 없습니다.
        </p>
      ) : (
        <ul>
          {work.recentOperations.map((operation) => (
            <li key={operation.id} className="border-b border-border-subtle">
              <Link
                className="flex min-h-11 items-center gap-3 px-3 py-1.5 active:bg-panel"
                href={DASHBOARD_HREF.workRecords as Route}
              >
                <time
                  dateTime={operation.workDate}
                  title={formatShortDate(operation.workDate)}
                  className="w-11 shrink-0 text-sm text-muted-foreground tabular-nums"
                >
                  {shortDate(operation.workDate)}
                </time>
                <span className="min-w-0 flex-1 truncate text-base">
                  {operation.title || operation.workType}
                </span>
                <StatusBadge tone={operationStatusTone(operation.status)}>
                  {operationStatusLabel(operation.status)}
                </StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PhoneSection>
  );
}

function FarmSection({
  farm,
  houses,
}: {
  farm: DashboardFarm;
  houses: DashboardHouse[];
}) {
  const number = "px-0 text-right";
  return (
    <PhoneSection
      title="농장"
      note={`${formatCount(farm.houseCount)}동 · ${formatCount(farm.physicalBedCount)}다이 · ${formatCount(farm.bedZoneCount)}구역`}
      action={
        <ScreenLink href={DASHBOARD_HREF.farmStatus}>농장 현황</ScreenLink>
      }
    >
      <table className="w-full table-fixed border-separate border-spacing-0 text-base tabular-nums [&_:is(td,th)]:border-b [&_:is(td,th)]:border-border-subtle [&_:is(td,th):last-child]:pr-3">
        <thead>
          <tr className="h-8 text-sm text-muted-foreground *:font-normal">
            <th scope="col" className="pl-3 text-left">
              동
            </th>
            <th scope="col" className={`${number} w-16`}>
              난 묶음
            </th>
            <th scope="col" className={`${number} w-15`}>
              주의
            </th>
            <th scope="col" className={`${number} w-18`}>
              이상
            </th>
          </tr>
        </thead>
        <tbody>
          {houses.map((house) => (
            <tr key={house.houseId}>
              <th scope="row" className="text-left font-semibold">
                <Link
                  className="flex h-11 items-center gap-0.5 pl-3"
                  href={houseHref(house.firstPhysicalBedId)}
                >
                  {house.houseNumber}동
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4.5 text-muted-foreground"
                  />
                </Link>
              </th>
              <td className={number}>{formatCount(house.orchidGroupCount)}</td>
              <LeftToDo count={house.warningGroupCount} tone="text-warning" />
              <LeftToDo
                count={house.abnormalGroupCount}
                tone="text-destructive"
              />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-11 font-semibold">
            <th
              scope="row"
              className="truncate pl-3 text-left text-[0.9375rem] font-normal text-muted-foreground"
            >
              합계 {formatCount(farm.totalQuantity)}분
            </th>
            <td className={number}>{formatCount(farm.orchidGroupCount)}</td>
            <td className={number}>{formatCount(farm.warningGroupCount)}</td>
            <td className={number}>{formatCount(farm.abnormalGroupCount)}</td>
          </tr>
        </tfoot>
      </table>
    </PhoneSection>
  );
}

function LeftToDo({ count, tone }: { count: number; tone: string }) {
  return (
    <td
      className={cn(
        "px-0 text-right",
        count > 0 ? `font-semibold ${tone}` : "text-muted-foreground",
      )}
    >
      {formatCount(count)}
    </td>
  );
}
