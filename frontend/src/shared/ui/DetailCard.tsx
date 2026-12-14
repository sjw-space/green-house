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
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`@container h-full min-h-0 min-w-0 overflow-y-auto rounded-md border border-border bg-white shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

export function DetailHeader({
  actions,
  primaryAction,
  eyebrow,
  eyebrowAside,
  meta,
  status,
  summary,
  title,
}: {
  /** 오른쪽 정렬되는 작업 버튼. 공간이 부족하면 뒤에서부터 `⋯` 메뉴로 모인다. */
  actions?: ReactNode;
  /** actions 오른쪽 끝에 항상 보이는 주요 작업. 메뉴로 접히지 않는다. */
  primaryAction?: ReactNode;
  /** @deprecated meta를 사용한다. */
  eyebrow?: ReactNode;
  /** @deprecated status를 사용한다. */
  eyebrowAside?: ReactNode;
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
            <p className="truncate text-xs font-medium text-muted-foreground">
              {metaItems.map((item, index) => (
                <span key={index}>
                  {index > 0 ? " · " : null}
                  {item}
                </span>
              ))}
            </p>
          ) : eyebrow || eyebrowAside ? (
            <div className="flex flex-wrap items-center gap-2">
              {eyebrow ? (
                <p className="text-xs font-semibold text-muted-foreground">
                  {eyebrow}
                </p>
              ) : null}
              {eyebrowAside}
            </div>
          ) : null}
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-lg leading-7 font-bold text-foreground">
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
    <section className="flex h-full min-h-0 items-center justify-center rounded-md border border-border bg-white p-8 text-center text-sm text-muted-foreground">
      {children}
    </section>
  );
}

type DetailSummaryItem = {
  label: string;
  value: ReactNode;
};

/** @deprecated 수치는 DetailStats, 속성은 DetailHeader meta를 사용한다. */
export function DetailSummary({
  align = "right",
  columns = "sm:grid-cols-4",
  items,
}: {
  align?: "left" | "center" | "right";
  columns?: string;
  items: DetailSummaryItem[];
}) {
  return (
    <div className={`grid grid-cols-2 gap-px bg-[#e5e9e3] ${columns}`}>
      {items.map((item) => (
        <div
          key={item.label}
          className={`bg-background px-3 py-2 ${summaryAlignClass(align)}`}
        >
          <p className="text-[11px] font-semibold text-muted-foreground">
            {item.label}
          </p>
          <p className="mt-1 text-sm font-bold text-foreground">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

type DetailStatItem = {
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

/** 헤더 아래 핵심 수치 띠. 수치만 넣고 속성 정보는 DetailHeader meta에 둔다. */
export function DetailStats({ items }: { items: DetailStatItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#fbfcfa] px-3 py-2 @md:auto-cols-fr @md:grid-flow-col @md:grid-cols-none @md:gap-x-0">
      {items.map((item, index) => (
        <div
          key={item.label}
          className={`flex min-w-0 flex-col gap-0.5 ${
            index > 0 ? "@md:border-l @md:border-[#e3e8e1] @md:pl-3" : ""
          } ${index < items.length - 1 ? "@md:pr-3" : ""}`}
        >
          <span className="text-[11px] font-semibold text-muted-foreground">
            {item.label}
          </span>
          <span
            className={`leading-7 font-bold tabular-nums ${statEmphasisClass(
              item.emphasis,
            )}`}
          >
            {item.value}
            {item.unit ? (
              <span className="ml-0.5 text-xs font-medium text-foreground">
                {item.unit}
              </span>
            ) : null}
            {item.sub ? (
              <span className="ml-1 text-xs font-medium text-muted-foreground">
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

function StatRatioBar({ value, total }: { value: number; total: number }) {
  const percent =
    total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0;
  return (
    <span
      aria-hidden="true"
      className="block h-1 overflow-hidden rounded-full bg-[#e3e8e1]"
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
}: {
  label: string;
  value?: string | null;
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

  if (!text) return null;
  const expandable = expanded || overflowing || text.includes("\n");
  return (
    <div className="flex items-start gap-3 border-b border-border-subtle px-3 py-2 text-sm leading-5">
      <span className="shrink-0 text-[11px] leading-5 font-semibold text-muted-foreground">
        {label}
      </span>
      <p
        ref={textRef}
        className={`min-w-0 flex-1 break-words text-foreground-subtle ${
          expanded ? "whitespace-pre-wrap" : "truncate"
        }`}
      >
        {text}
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
  disabled?: boolean;
  href?: string;
  icon?: ComponentType<LucideProps>;
  tone?: DetailActionTone;
  onClick?: MouseEventHandler<HTMLButtonElement>;
};

export function DetailActionButton({
  "aria-expanded": ariaExpanded,
  children,
  disabled = false,
  href,
  icon: Icon,
  tone = "default",
  onClick,
}: DetailActionButtonProps) {
  const className = [
    "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold disabled:opacity-60",
    actionToneClass(tone),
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

function summaryAlignClass(align: "left" | "center" | "right") {
  if (align === "center") {
    return "text-center";
  }
  if (align === "right") {
    return "text-right";
  }
  return "text-left";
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
