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
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { InfoPopover } from "@/shared/ui/InfoPopover";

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
      className={`@container h-full min-h-0 min-w-0 overflow-y-auto rounded-md border border-border bg-white mobile-detail:rounded-none mobile-detail:border-0 flush:rounded-none flush:border-0 ${className}`}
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
    <header
      data-detail-head
      className="max-lg:border-b max-lg:border-border-subtle"
    >
      <div className="flex items-center gap-3 px-(--pane-x) py-2 lg:min-h-16">
        <div
          className={`min-w-0 ${hasActions ? "max-w-[65%] shrink" : "flex-1"}`}
        >
          {metaItems.length > 0 ? (
            <p className="truncate text-xs text-muted-foreground max-lg:whitespace-normal lg:text-meta">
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
          {/* The state moves under the name before the name is cut. */}
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 lg:gap-x-2.5 lg:[&>[data-slot=status-badge]]:text-sm">
            <h2 className="max-w-full truncate text-lg leading-7 font-bold text-foreground max-lg:line-clamp-2 max-lg:whitespace-normal lg:text-xl">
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
        <div className="max-lg:border-t max-lg:border-border-subtle">
          {summary}
        </div>
      ) : null}
    </header>
  );
}

export function DetailEmpty({ children }: { children: ReactNode }) {
  return (
    <section className="flex h-full min-h-0 items-center justify-center rounded-md border border-border bg-white p-8 text-center text-sm text-muted-foreground mobile-detail:rounded-none mobile-detail:border-0 flush:rounded-none flush:border-0">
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
  /** 남은 일을 세는 수치만, 1 이상일 때 그 상태의 색을 쓴다. */
  emphasis?: "default" | "info" | "warning";
};

/**
 * 헤더 아래 핵심 수치 띠. 수치만 넣고 속성 정보는 DetailHeader meta에 둔다.
 * 휴대폰 상세에서는 이름과 값을 한 줄에 붙여 낮게 표시한다.
 */
export function DetailStats({ items }: { items: DetailStatItem[] }) {
  // 휴대폰 2열에서 한 줄을 다 쓰는 항목: 보조 설명이 붙은 값, 긴 글자 값, 짝 없이 남는 마지막 값
  const needsRow = (item: DetailStatItem) =>
    Boolean(item.sub) || isLongText(item.value);
  const halfRowCount = items.filter((item) => !needsRow(item)).length;
  const fillsRow = (item: DetailStatItem, index: number) =>
    needsRow(item) || (index === items.length - 1 && halfRowCount % 2 === 1);
  return (
    <div
      data-detail-head
      className="grid grid-cols-2 gap-x-4 gap-y-3 px-(--pane-x) py-2 lg:pt-0.5 lg:pb-2.5 @md:auto-cols-fr @md:grid-flow-col @md:grid-cols-none @md:gap-x-0 mobile-detail:gap-y-1.5 mobile-detail:py-2.5"
    >
      {items.map((item, index) => (
        <div
          key={item.label}
          className={`flex min-w-0 flex-col max-lg:gap-0.5 mobile-detail:flex-row mobile-detail:flex-wrap mobile-detail:items-baseline mobile-detail:gap-x-1.5 mobile-detail:gap-y-0 ${
            fillsRow(item, index) ? "mobile-detail:@max-md:col-span-2" : ""
          } ${
            index > 0
              ? "@md:border-l @md:border-border-subtle @md:pl-3 lg:@md:pl-4"
              : ""
          } ${index < items.length - 1 ? "@md:pr-3" : ""}`}
        >
          <span className="text-[11px] text-muted-foreground lg:text-meta mobile-detail:shrink-0 mobile-detail:text-xs">
            {item.label}
          </span>
          <span
            className={`text-base leading-7 font-semibold tabular-nums lg:text-xl lg:leading-6.5 mobile-detail:min-w-0 mobile-detail:text-base mobile-detail:leading-6 ${statEmphasisClass(
              item.emphasis,
            )} ${needsRow(item) ? "mobile-detail:break-keep" : "mobile-detail:whitespace-nowrap"}`}
          >
            {item.value}
            {item.unit ? (
              <span className="ml-0.5 text-xs font-normal text-foreground lg:text-sm mobile-detail:ml-0 mobile-detail:text-base mobile-detail:leading-6 mobile-detail:font-semibold mobile-detail:text-inherit">
                {item.unit}
              </span>
            ) : null}
            {item.sub ? (
              <span className="ml-1 text-xs font-normal text-muted-foreground lg:text-meta mobile-detail:inline-block">
                {item.sub}
              </span>
            ) : null}
          </span>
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

function statEmphasisClass(emphasis: DetailStatItem["emphasis"]) {
  if (emphasis === "info") return "text-info";
  if (emphasis === "warning") return "text-warning";
  return "text-foreground";
}

/** 패널 폭에 따라 여러 열로 배치되는 속성 목록. 넓은 화면에서는 이름을 값의 왼쪽에 둔다. */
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
      className={`grid grid-cols-1 gap-x-6 gap-y-2.5 lg:gap-y-3 max-lg:@md:grid-cols-2 lg:@xl:grid-cols-2 max-lg:@3xl:grid-cols-3 ${
        inset ? "px-(--pane-x) py-2 lg:py-3" : ""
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
    <div
      className={`min-w-0 lg:flex lg:gap-x-3 ${span === "full" ? "col-span-full" : ""}`}
    >
      <dt className="text-[11px] text-muted-foreground lg:w-22 lg:shrink-0 lg:text-meta">
        {label}
      </dt>
      <dd className="min-w-0 text-sm break-words whitespace-pre-wrap text-foreground max-lg:mt-0.5">
        {empty ? "-" : value}
      </dd>
    </div>
  );
}

/** 메모처럼 길이가 다양한 텍스트를 한 줄로 줄여 표시한다. 넘치거나 여러 줄이면 펼칠 수 있다. */
export function DetailNote({
  label,
  value,
  info,
}: {
  label: string;
  value?: string | null;
  /** 이름 옆 `?`를 누르면 보이는 설명. */
  info?: ReactNode;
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
    <div
      data-detail-head
      className="flex items-start gap-3 px-(--pane-x) py-2 text-sm leading-5 max-lg:border-b max-lg:border-border-subtle"
    >
      <span className="flex shrink-0 items-center text-[11px] leading-5 text-muted-foreground lg:w-22 lg:text-meta">
        {label}
        {info ? <InfoPopover label={label}>{info}</InfoPopover> : null}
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
          className="shrink-0 text-xs leading-5 text-primary-strong hover:underline lg:-my-1.5 lg:h-8 lg:rounded-sm lg:border lg:border-input lg:px-3 lg:text-sm lg:text-foreground-subtle lg:hover:bg-panel lg:hover:no-underline"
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
    <p
      data-detail-foot
      className="mt-auto border-t border-border-subtle px-(--pane-x) py-2 text-[11px] text-muted-foreground lg:text-meta"
    >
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
  tone?: DetailActionTone;
  onClick?: MouseEventHandler<HTMLButtonElement>;
};

export function DetailActionButton({
  "aria-expanded": ariaExpanded,
  children,
  className: extraClassName = "",
  disabled = false,
  href,
  tone = "default",
  onClick,
}: DetailActionButtonProps) {
  const className = [
    "inline-flex h-8 items-center rounded-sm border px-3 text-xs whitespace-nowrap disabled:opacity-60 lg:text-sm",
    actionToneClass(tone),
    extraClassName,
  ].join(" ");
  if (href) {
    return (
      <Link className={className} href={href as Route}>
        {children}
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
      {children}
    </button>
  );
}

function actionToneClass(tone: DetailActionTone) {
  if (tone === "primary") {
    return "border-primary bg-primary text-white hover:bg-primary-strong";
  }
  if (tone === "danger") {
    return "border-destructive-border bg-white text-destructive hover:bg-destructive-soft";
  }
  return "border-input bg-white text-foreground-subtle hover:bg-panel";
}

const ACTION_GAP = 6;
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
      className="relative flex min-w-8 flex-1 items-center justify-end gap-1.5 [&>*]:shrink-0"
      style={{ minWidth: reservedWidth || undefined }}
    >
      <div
        ref={measureRef}
        className="pointer-events-none invisible absolute top-0 right-0 flex w-max items-center gap-1.5"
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
          className="pointer-events-none invisible absolute top-0 right-0 w-max lg:pl-2.5"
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-input bg-white text-foreground-subtle hover:bg-panel"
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
            <div className="absolute top-9 right-0 z-30 flex w-48 flex-col gap-1 rounded-sm border border-input bg-white p-2 shadow-lg [&>*]:w-full [&>*]:justify-start">
              {overflow.map((item, index) => (
                <Fragment key={index}>{item}</Fragment>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Apart from the others, so it is not pressed for one of them. */}
      {pinned ? <div className="shrink-0 lg:pl-2.5">{pinned}</div> : null}
    </div>
  );
}
