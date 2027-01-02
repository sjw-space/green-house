"use client";

import Link from "next/link";
import type { Route } from "next";
import { MoreHorizontal } from "lucide-react";
import {
  Children,
  Fragment,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/shared/lib/cn";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { InfoPopover } from "@/shared/ui/InfoPopover";

/** The bottom of the card, where a phone keeps the buttons of the header (`phoneBar`). */
const PhoneBarContext = createContext<HTMLElement | null>(null);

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
  const [phoneBar, setPhoneBar] = useState<HTMLElement | null>(null);
  return (
    <section
      aria-label={label}
      // Phones: the whole card scrolls, its parts are as high as what they hold.
      className={`@container h-full min-h-0 min-w-0 overflow-y-auto rounded-md border border-border bg-white max-lg:flex max-lg:flex-col max-lg:*:shrink-0 mobile-detail:rounded-none mobile-detail:border-0 flush:rounded-none flush:border-0 ${className}`}
    >
      <PhoneBarContext value={phoneBar}>{children}</PhoneBarContext>
      <div
        ref={setPhoneBar}
        className="sticky bottom-0 z-20 mt-auto empty:hidden lg:hidden"
      />
    </section>
  );
}

export function DetailHeader({
  actions,
  primaryAction,
  meta,
  phoneBar,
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
  /**
   * 휴대폰에서 버튼을 화면 아래 막대로 내린다. 지금 할 일이 있는 상세에만 쓴다. 값은 primaryAction
   * 옆에 그대로 보일 actions의 수이고, 나머지는 `⋯`에 모인다.
   */
  phoneBar?: number;
  /** 제목 옆에 붙는 상태 배지. */
  status?: ReactNode;
  /** DetailStats 등 헤더 아래 요약 영역. */
  summary?: ReactNode;
  /** 선택한 대상을 식별하는 이름. "OO 상세" 같은 고정 문구를 쓰지 않는다. */
  title: ReactNode;
}) {
  const phoneBarSlot = useContext(PhoneBarContext);
  const phone = useMobileLayout() === true;
  const inPhoneBar = phone && phoneBar != null && phoneBarSlot != null;
  const hasActions = Boolean(actions || primaryAction) && !inPhoneBar;
  const metaItems = (meta ?? []).filter(
    (item) => item != null && item !== false && item !== "",
  );
  return (
    <header
      data-detail-head
      className={summary ? undefined : "max-lg:border-b max-lg:border-border"}
    >
      <div className="flex items-center gap-3 px-(--pane-x) py-2 max-lg:py-3 lg:min-h-16">
        <div
          className={`min-w-0 ${hasActions ? "max-w-[65%] shrink" : "flex-1"}`}
        >
          {metaItems.length > 0 ? (
            <p className="truncate text-sm text-muted-foreground max-lg:whitespace-normal lg:text-meta">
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
            <h2 className="max-w-full truncate text-xl leading-7 font-semibold text-foreground max-lg:line-clamp-2 max-lg:whitespace-normal lg:font-bold">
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
        <div className="max-lg:border-t max-lg:border-b max-lg:border-t-border max-lg:border-b-border-strong">
          {summary}
        </div>
      ) : null}
      {inPhoneBar && (actions || primaryAction)
        ? createPortal(
            <DetailPhoneBar
              actions={flattenActions(actions)}
              beside={phoneBar}
              primary={primaryAction}
            />,
            phoneBarSlot,
          )
        : null}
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
 * 휴대폰에서도 이름을 수치 위에 둔다. 값이 길지 않으면 셋까지 한 줄에 놓는다.
 */
export function DetailStats({ items }: { items: DetailStatItem[] }) {
  // 좁은 3열에 들어가지 않는 값이 하나라도 있으면 2열로 둔다.
  const columns =
    items.length === 3 && !items.some((item) => isWideValue(item)) ? 3 : 2;
  // 짝 없이 남는 마지막 값은 한 줄을 다 쓴다.
  const fillsRow = (index: number) =>
    columns === 2 && index === items.length - 1 && index % 2 === 0;
  return (
    <div
      data-detail-head
      className={cn(
        "grid gap-y-3 max-lg:py-3 lg:pt-0.5 lg:pb-2.5 @md:auto-cols-fr @md:grid-flow-col @md:px-(--pane-x)",
        columns === 3 ? "@max-md:grid-cols-3" : "@max-md:grid-cols-2",
      )}
    >
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            "flex min-w-0 flex-col border-border-subtle @max-md:px-(--pane-x)",
            fillsRow(index) && "@max-md:col-span-2",
            index % columns > 0 && "@max-md:border-l",
            index > 0 && "@md:border-l @md:pl-4",
            index < items.length - 1 && "@md:pr-3",
          )}
        >
          <span className="text-sm text-muted-foreground lg:text-meta">
            {item.label}
          </span>
          <span
            className={cn(
              "text-xl leading-7 font-semibold tabular-nums lg:leading-6.5",
              statEmphasisClass(item.emphasis),
              isLongText(item.value)
                ? "max-lg:break-keep"
                : "max-lg:whitespace-nowrap",
            )}
          >
            {item.value}
            {item.unit ? (
              <span className="ml-0.5 text-sm font-normal text-foreground">
                {item.unit}
              </span>
            ) : null}
            {item.sub ? (
              <span className="text-meta leading-4.5 font-normal text-muted-foreground max-lg:block max-lg:whitespace-normal lg:ml-1">
                {item.sub}
              </span>
            ) : null}
          </span>
        </div>
      ))}
    </div>
  );
}

function isWideValue({ value, unit }: DetailStatItem) {
  const text = `${typeof value === "string" || typeof value === "number" ? value : ""}${typeof unit === "string" ? unit : ""}`;
  return text.length > 9 || isLongText(value);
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
      className={`grid grid-cols-1 gap-x-6 gap-y-1.5 lg:gap-y-3 @xl:grid-cols-2 ${
        inset ? "px-(--pane-x) py-2.5 lg:py-3" : ""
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
      className={`flex min-w-0 gap-x-2 lg:gap-x-3 ${span === "full" ? "col-span-full" : ""}`}
    >
      <dt className="w-22 shrink-0 text-sm text-muted-foreground max-lg:leading-5.5 lg:text-meta">
        {label}
      </dt>
      <dd className="min-w-0 flex-1 text-sm break-words whitespace-pre-wrap text-foreground max-lg:text-[0.9375rem] max-lg:leading-5.5">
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
      className="flex items-start gap-3 px-(--pane-x) py-2 text-sm leading-5 max-lg:gap-2 max-lg:py-2.5 max-lg:text-[0.9375rem]"
    >
      <span className="flex w-22 shrink-0 items-center text-sm leading-5 text-muted-foreground lg:text-meta">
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
          className="-my-1.5 h-8 shrink-0 rounded-sm border border-input px-3 text-sm leading-5 text-foreground-subtle hover:bg-panel"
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
      className="px-(--pane-x) py-2 text-meta text-muted-foreground max-lg:py-3 lg:mt-auto lg:border-t lg:border-border-subtle"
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
    "inline-flex h-8 items-center rounded-sm border px-3 text-sm whitespace-nowrap disabled:opacity-60 max-lg:h-11 max-lg:px-3.5 max-lg:text-[0.9375rem]",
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
const MORE_BUTTON_WIDTH = { wide: 32, phone: 44 };

function flattenActions(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flattenActions(child.props.children)
      : [child],
  );
}

/**
 * 작업 버튼을 오른쪽 정렬로 표시하고, 폭이 부족하면 넘치는 버튼을 뒤에서부터 `⋯` 메뉴로 모은다.
 * pinned는 항상 맨 오른쪽에 표시한다. 휴대폰에서는 pinned만 남기고 모두 메뉴에 둔다.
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
  const itemCount = items.length;
  const phone = useMobileLayout() === true;
  const onlyPinned = phone && Boolean(pinned);

  useEffect(() => {
    const root = rootRef.current;
    const measure = measureRef.current;
    if (!root || !measure) return;

    function sync() {
      if (!root || !measure) return;
      const available = root.clientWidth;
      // An action this width does not offer is not drawn, and needs no menu.
      const widths = Array.from(measure.children).map(
        (element) => (element as HTMLElement).offsetWidth,
      );
      const moreWidth = phone
        ? MORE_BUTTON_WIDTH.phone
        : MORE_BUTTON_WIDTH.wide;
      const pinnedWidth = pinnedMeasureRef.current?.offsetWidth ?? 0;
      const pinnedSpace = pinnedWidth > 0 ? pinnedWidth + ACTION_GAP : 0;
      const allWidth =
        widths.reduce((sum, width) => sum + width, 0) +
        ACTION_GAP * Math.max(0, widths.length - 1) +
        pinnedSpace;
      const drawn = widths.some((width) => width > 0);

      let next = widths.length;
      if (drawn && onlyPinned) next = 0;
      else if (allWidth > available) {
        let used = moreWidth + pinnedSpace;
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
        drawn ? Math.min(allWidth, moreWidth + pinnedSpace) : pinnedWidth,
      );
    }

    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(root);
    observer.observe(measure);
    if (pinnedMeasureRef.current) observer.observe(pinnedMeasureRef.current);
    return () => observer.disconnect();
  }, [itemCount, onlyPinned, phone]);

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

      {overflow.length > 0 ? <MoreActions items={overflow} /> : null}

      {/* Apart from the others, so it is not pressed for one of them. */}
      {pinned ? <div className="shrink-0 lg:pl-2.5">{pinned}</div> : null}
    </div>
  );
}

/** The `⋯` button with the actions there is no room for. */
function MoreActions({
  items,
  upward = false,
}: {
  items: ReactNode[];
  upward?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      )
        setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  return (
    <div
      ref={rootRef}
      data-detail-more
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
        className={cn(
          "inline-flex h-8 w-8 items-center justify-center rounded-sm border border-input bg-white text-foreground-subtle hover:bg-panel",
          upward ? "size-12" : "max-lg:size-11",
        )}
        type="button"
        aria-label="상세 작업 더보기"
        title="상세 작업 더보기"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <MoreHorizontal
          className="h-3.5 w-3.5 max-lg:size-5"
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          className={cn(
            "absolute z-30 flex w-48 flex-col gap-1 rounded-sm border border-input bg-white p-2 shadow-lg [&>*]:w-full [&>*]:justify-start",
            upward ? "bottom-13 left-0" : "top-9 right-0 max-lg:top-12",
          )}
        >
          {items.map((item, index) => (
            <Fragment key={index}>{item}</Fragment>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** What can be done with the item, in reach of the thumb. */
function DetailPhoneBar({
  actions,
  beside,
  primary,
}: {
  actions: ReactNode[];
  beside: number;
  primary: ReactNode;
}) {
  const shown = actions.slice(0, beside);
  const rest = actions.slice(beside);
  return (
    <div
      data-detail-actions
      className="flex flex-wrap gap-2 border-t border-border bg-white px-3 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]"
    >
      {rest.length > 0 ? <MoreActions upward items={rest} /> : null}
      {shown.map((item, index) => (
        <div key={index} className={phoneBarButton}>
          {item}
        </div>
      ))}
      {primary ? (
        <div
          className={cn(
            phoneBarButton,
            // With several others beside it the main one takes a line of its own.
            shown.length > 1 ? "basis-full" : "flex-[1.7]",
          )}
        >
          {primary}
        </div>
      ) : null}
    </div>
  );
}

const phoneBarButton =
  "flex flex-1 empty:hidden *:h-12! *:w-full *:justify-center *:px-2! *:text-base!";
