"use client";

import Link from "next/link";
import type { Route } from "next";
import { MoreHorizontal } from "lucide-react";
import {
  Children,
  Fragment,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import type { LucideProps } from "lucide-react";

export function DetailCard({
  children,
  className = "",
  label,
}: {
  children: ReactNode;
  className?: string;
  /** 패널을 이름 있는 영역(region)으로 노출할 때 쓴다. */
  label?: string;
}) {
  return (
    <section
      aria-label={label}
      className={`@container h-full min-h-0 min-w-0 overflow-y-auto rounded-md border border-border bg-white shadow-sm mobile-detail:rounded-none mobile-detail:border-0 mobile-detail:shadow-none ${className}`}
    >
      {children}
    </section>
  );
}

export function DetailHeader({
  actions,
  primaryAction,
  meta,
  status,
  summary,
  title,
}: {
  /**
   * 오른쪽 정렬되는 작업 버튼. 공간이 부족하면 뒤에서부터 `⋯` 메뉴로 모이므로
   * 일반 작업 → 상태 전환 → 되돌릴 수 없는 작업 순서로 둔다(docs/04-architecture.md).
   */
  actions?: ReactNode;
  /**
   * actions 오른쪽 끝에 항상 보이는 작업 하나. 메뉴로 접히지 않는다. 지금 가능한 다음 단계
   * 작업을 강조색으로, 없으면 가장 자주 쓰는 일반 작업을 둔다.
   */
  primaryAction?: ReactNode;
  /** 식별자·유형·일자처럼 목록과 겹치는 보조 속성. ` · `로 이어 한 줄에 표시한다. */
  meta?: ReactNode[];
  /** 제목 옆에 붙는 상태 배지. */
  status?: ReactNode;
  /** DetailStats 등 헤더 아래 요약 영역. */
  summary?: ReactNode;
  /** 선택한 대상을 식별하는 이름. "OO 상세" 같은 고정 문구를 쓰지 않는다. */
  title: ReactNode;
}) {
  const hasActions = Boolean(actions || primaryAction);
  const metaItems = (meta ?? []).filter(
    (item) => item != null && item !== false && item !== "",
  );
  return (
    <header className="border-b border-border-subtle">
      <div className="flex items-center gap-3 px-3 py-2">
        <div
          className={`min-w-0 ${hasActions ? "max-w-[65%] shrink" : "flex-1"}`}
        >
          {metaItems.length > 0 ? (
            <p className="truncate text-xs font-medium text-muted-foreground max-lg:whitespace-normal">
              {metaItems.map((item, index) => (
                <Fragment key={index}>
                  {index > 0 ? " " : null}
                  {/* Phones wrap between items, never inside a date. */}
                  <span className="max-lg:inline-block max-lg:max-w-full max-lg:truncate max-lg:align-bottom">
                    {item}
                    {index < metaItems.length - 1 ? " ·" : null}
                  </span>
                </Fragment>
              ))}
            </p>
          ) : null}
          <div className="flex min-w-0 items-center gap-x-2 max-lg:flex-wrap">
            <h2 className="truncate text-lg leading-7 font-bold text-foreground max-lg:line-clamp-2 max-lg:whitespace-normal">
              {title}
            </h2>
            {status}
          </div>
        </div>
        {hasActions ? (
          <DetailHeaderActions pinned={primaryAction}>
            {actions}
          </DetailHeaderActions>
        ) : null}
      </div>
      {summary ? (
        <div className="border-t border-border-subtle">{summary}</div>
      ) : null}
    </header>
  );
}

export function DetailEmpty({ children }: { children: ReactNode }) {
  return (
    <section className="flex h-full min-h-0 items-center justify-center rounded-md border border-border bg-white p-8 text-center text-sm text-muted-foreground mobile-detail:rounded-none mobile-detail:border-0 mobile-detail:shadow-none">
      {children}
    </section>
  );
}

export type DetailStatItem = {
  label: string;
  value: ReactNode;
  unit?: ReactNode;
  /** 값 뒤에 붙는 보조 설명. 예: "/ 보유 420분" */
  sub?: ReactNode;
  /** primary는 화면당 하나만 사용한다. */
  emphasis?: "default" | "primary" | "warning";
  /** 서버가 준 두 값의 비율을 막대로 표시한다. 업무 계산에 쓰지 않는다. */
  ratio?: { value: number; total: number };
};

/**
 * 헤더 아래 핵심 수치 띠. 수치만 넣고 속성 정보는 DetailHeader meta에 둔다.
 * 휴대폰 상세에서는 이름과 값을 한 줄에 붙여 낮게 표시하고 비율 막대는 숨긴다.
 */
export function DetailStats({ items }: { items: DetailStatItem[] }) {
  // 휴대폰 2열에서 한 줄을 다 쓰는 항목: 보조 설명이 붙은 값, 긴 글자 값, 짝 없이 남는 마지막 값
  const needsRow = (item: DetailStatItem) =>
    Boolean(item.sub) || isLongText(item.value);
  const halfRowCount = items.filter((item) => !needsRow(item)).length;
  const fillsRow = (item: DetailStatItem, index: number) =>
    needsRow(item) || (index === items.length - 1 && halfRowCount % 2 === 1);
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#fbfcfa] px-3 py-2 @md:auto-cols-fr @md:grid-flow-col @md:grid-cols-none @md:gap-x-0 mobile-detail:gap-y-1.5 mobile-detail:bg-white mobile-detail:py-2.5">
      {items.map((item, index) => (
        <div
          key={item.label}
          className={`flex min-w-0 flex-col gap-0.5 mobile-detail:flex-row mobile-detail:flex-wrap mobile-detail:items-baseline mobile-detail:gap-x-1.5 mobile-detail:gap-y-0 ${
            fillsRow(item, index) ? "mobile-detail:@max-md:col-span-2" : ""
          } ${
            index > 0 ? "@md:border-l @md:border-[#e3e8e1] @md:pl-3" : ""
          } ${index < items.length - 1 ? "@md:pr-3" : ""}`}
        >
          <span className="text-[11px] font-semibold text-muted-foreground mobile-detail:shrink-0 mobile-detail:text-xs">
            {item.label}
          </span>
          <span
            className={`leading-7 font-bold tabular-nums mobile-detail:min-w-0 mobile-detail:text-base mobile-detail:leading-6 ${statEmphasisClass(
              item.emphasis,
            )} ${needsRow(item) ? "mobile-detail:break-keep" : "mobile-detail:whitespace-nowrap"}`}
          >
            {item.value}
            {item.unit ? (
              <span className="ml-0.5 text-xs font-medium text-foreground mobile-detail:ml-0 mobile-detail:text-base mobile-detail:leading-6 mobile-detail:font-bold mobile-detail:text-inherit">
                {item.unit}
              </span>
            ) : null}
            {item.sub ? (
              <span className="ml-1 text-xs font-medium text-muted-foreground mobile-detail:inline-block">
                {item.sub}
              </span>
            ) : null}
          </span>
          {item.ratio ? <StatRatioBar {...item.ratio} /> : null}
        </div>
      ))}
    </div>
  );
}

/** 위치처럼 반 칸에 들어가지 않는 글자 값. 수치와 날짜는 해당하지 않는다. */
function isLongText(value: ReactNode) {
  return (
    typeof value === "string" &&
    value.length > 8 &&
    /[^\d\s,.:~원-]/.test(value)
  );
}

function StatRatioBar({ value, total }: { value: number; total: number }) {
  const percent =
    total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0;
  return (
    <span
      aria-hidden="true"
      className="block h-1 overflow-hidden rounded-full bg-[#e3e8e1] mobile-detail:hidden"
    >
      <span
        className="block h-1 rounded-full bg-primary"
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}

function statEmphasisClass(emphasis: DetailStatItem["emphasis"]) {
  if (emphasis === "primary") return "text-2xl text-primary-strong";
  if (emphasis === "warning") return "text-base text-warning";
  return "text-base text-foreground";
}

/** 패널 폭에 따라 1→2→3열로 배치되는 속성 목록. */
export function DetailFields({
  children,
  className = "",
  inset = true,
}: {
  children: ReactNode;
  className?: string;
  /** false면 바깥 여백 없이 부모 영역 안에 배치한다. */
  inset?: boolean;
}) {
  return (
    <dl
      className={`grid grid-cols-1 gap-x-6 gap-y-2.5 @md:grid-cols-2 @3xl:grid-cols-3 ${
        inset ? "px-3 py-2" : ""
      } ${className}`}
    >
      {children}
    </dl>
  );
}

export function DetailField({
  label,
  value,
  span,
  hideWhenEmpty = true,
}: {
  label: string;
  value: ReactNode;
  /** full: 긴 텍스트처럼 한 줄 전체를 사용한다. */
  span?: "full";
  hideWhenEmpty?: boolean;
}) {
  const empty =
    value == null ||
    value === false ||
    (typeof value === "string" && value.trim() === "");
  if (empty && hideWhenEmpty) return null;
  return (
    <div className={`min-w-0 ${span === "full" ? "col-span-full" : ""}`}>
      <dt className="text-[11px] font-semibold text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm break-words whitespace-pre-wrap text-foreground">
        {empty ? "-" : value}
      </dd>
    </div>
  );
}

/** 메모처럼 길이가 다양한 텍스트를 한 줄로 줄여 표시한다. 넘치거나 여러 줄이면 펼칠 수 있다. */
export function DetailNote({
  label,
  value,
  hint,
  action,
  className = "",
}: {
  label: string;
  value?: string | null;
  /** 이름 옆에 붙는 짧은 설명. 예: "인쇄됨" */
  hint?: string;
  /** 오른쪽 끝의 작업 버튼. 있으면 내용이 비어도 줄을 표시한다. */
  action?: ReactNode;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const text = value?.trim() ?? "";

  useEffect(() => {
    const element = textRef.current;
    if (!element || expanded) return;
    const sync = () =>
      setOverflowing(element.scrollWidth > element.clientWidth + 1);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  if (!text && !action) return null;
  const expandable =
    text !== "" && (expanded || overflowing || text.includes("\n"));
  return (
    <div
      className={`flex items-start gap-3 border-b border-border-subtle px-3 py-2 text-sm leading-5 ${className}`}
    >
      <span className="shrink-0 text-[11px] leading-5 font-semibold text-muted-foreground">
        {label}
        {hint ? <span className="ml-1 font-normal">{hint}</span> : null}
      </span>
      <p
        ref={textRef}
        className={`min-w-0 flex-1 break-words text-foreground-subtle ${
          expanded ? "whitespace-pre-wrap" : "truncate"
        }`}
      >
        {text || <span className="text-muted-foreground">없음</span>}
      </p>
      {expandable ? (
        <button
          type="button"
          aria-expanded={expanded}
          className="shrink-0 text-xs leading-5 font-semibold text-primary-strong hover:underline"
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? "접기" : "더보기"}
        </button>
      ) : null}
      {action}
    </div>
  );
}

/** 등록·수정일 같은 감사 정보를 카드 하단 한 줄로 표시한다. */
export function DetailFooterMeta({ items }: { items: ReactNode[] }) {
  const visible = items.filter(
    (item) => item != null && item !== false && item !== "",
  );
  if (visible.length === 0) return null;
  return (
    <p className="border-t border-border-subtle px-3 py-2 text-[11px] text-muted-foreground">
      {visible.map((item, index) => (
        <span key={index}>
          {index > 0 ? " · " : null}
          {item}
        </span>
      ))}
    </p>
  );
}

type DetailActionTone = "default" | "primary" | "danger";

type DetailActionButtonProps = {
  "aria-expanded"?: boolean;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  href?: string;
  icon?: ComponentType<LucideProps>;
  tone?: DetailActionTone;
  onClick?: MouseEventHandler<HTMLButtonElement>;
};

export function DetailActionButton({
  "aria-expanded": ariaExpanded,
  children,
  className: extraClassName = "",
  disabled = false,
  href,
  icon: Icon,
  tone = "default",
  onClick,
}: DetailActionButtonProps) {
  const className = [
    "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold disabled:opacity-60",
    actionToneClass(tone),
    extraClassName,
  ].join(" ");
  const content = (
    <>
      {Icon ? (
        <Icon className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
      ) : null}
      {children}
    </>
  );

  if (href) {
    return (
      <Link className={className} href={href as Route}>
        {content}
      </Link>
    );
  }

  return (
    <button
      className={className}
      type="button"
      aria-expanded={ariaExpanded}
      disabled={disabled}
      onClick={onClick}
    >
      {content}
    </button>
  );
}

function actionToneClass(tone: DetailActionTone) {
  if (tone === "primary") {
    return "bg-primary text-white";
  }
  if (tone === "danger") {
    return "border border-destructive-border bg-white text-destructive";
  }
  return "border border-input bg-white text-foreground-subtle";
}

const ACTION_GAP = 8;
const MORE_BUTTON_WIDTH = 32;

function flattenActions(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flattenActions(child.props.children)
      : [child],
  );
}

/**
 * 작업 버튼을 오른쪽 정렬로 표시하고, 폭이 부족하면 넘치는 버튼을 뒤에서부터 `⋯` 메뉴로 모은다.
 * pinned는 항상 맨 오른쪽에 표시한다.
 */
function DetailHeaderActions({
  children,
  pinned,
}: {
  children?: ReactNode;
  pinned?: ReactNode;
}) {
  const items = flattenActions(children);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const pinnedMeasureRef = useRef<HTMLDivElement | null>(null);
  const [visibleCount, setVisibleCount] = useState(items.length);
  const [reservedWidth, setReservedWidth] = useState(0);
  const [open, setOpen] = useState(false);
  const itemCount = items.length;

  useEffect(() => {
    const root = rootRef.current;
    const measure = measureRef.current;
    if (!root || !measure) return;

    function sync() {
      if (!root || !measure) return;
      const available = root.clientWidth;
      const widths = Array.from(measure.children).map(
        (element) => (element as HTMLElement).offsetWidth,
      );
      const pinnedWidth = pinnedMeasureRef.current?.offsetWidth ?? 0;
      const pinnedSpace = pinnedWidth > 0 ? pinnedWidth + ACTION_GAP : 0;
      const allWidth =
        widths.reduce((sum, width) => sum + width, 0) +
        ACTION_GAP * Math.max(0, widths.length - 1) +
        pinnedSpace;

      let next = widths.length;
      if (allWidth > available) {
        let used = MORE_BUTTON_WIDTH + pinnedSpace;
        next = 0;
        for (const width of widths) {
          if (used + width + ACTION_GAP > available) break;
          used += width + ACTION_GAP;
          next += 1;
        }
      }
      setVisibleCount((current) => (current === next ? current : next));
      // Keep room for what never collapses, so the title shrinks instead of being covered.
      setReservedWidth(
        widths.length > 0
          ? Math.min(allWidth, MORE_BUTTON_WIDTH + pinnedSpace)
          : pinnedWidth,
      );
      if (next >= widths.length) setOpen(false);
    }

    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(root);
    observer.observe(measure);
    if (pinnedMeasureRef.current) observer.observe(pinnedMeasureRef.current);
    return () => observer.disconnect();
  }, [itemCount]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        target instanceof Node &&
        rootRef.current &&
        !rootRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  const shown = Math.min(visibleCount, itemCount);
  const visible = items.slice(0, shown);
  const overflow = items.slice(shown);

  return (
    <div
      ref={rootRef}
      className="relative flex min-w-8 flex-1 items-center justify-end gap-2 [&>*]:shrink-0"
      style={{ minWidth: reservedWidth || undefined }}
    >
      <div
        ref={measureRef}
        className="pointer-events-none invisible absolute top-0 right-0 flex w-max items-center gap-2"
        aria-hidden="true"
      >
        {items.map((item, index) => (
          <div key={index} className="shrink-0">
            {item}
          </div>
        ))}
      </div>
      {pinned ? (
        <div
          ref={pinnedMeasureRef}
          className="pointer-events-none invisible absolute top-0 right-0 w-max"
          aria-hidden="true"
        >
          {pinned}
        </div>
      ) : null}

      {visible.map((item, index) => (
        <Fragment key={index}>{item}</Fragment>
      ))}

      {overflow.length > 0 ? (
        <div
          className="relative shrink-0"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setOpen(false);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && open) {
              event.stopPropagation();
              setOpen(false);
            }
          }}
        >
          <button
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-input bg-white text-foreground-subtle hover:bg-muted"
            type="button"
            aria-label="상세 작업 더보기"
            title="상세 작업 더보기"
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
          >
            <MoreHorizontal
              className="h-3.5 w-3.5"
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </button>

          {open ? (
            <div className="absolute top-9 right-0 z-30 flex w-48 flex-col gap-1 rounded-md border border-border bg-white p-2 shadow-xl [&>*]:w-full [&>*]:justify-start">
              {overflow.map((item, index) => (
                <Fragment key={index}>{item}</Fragment>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {pinned ? <div className="shrink-0">{pinned}</div> : null}
    </div>
  );
}
