"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Funnel, X } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { useBackLayer } from "@/shared/lib/useBackLayer";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { Dialog } from "@/shared/ui/primitives/dialog";
import { SheetActions, SheetContent } from "@/shared/ui/primitives/sheet";
import {
  FilterInput,
  FilterResetButton,
  FilterSearchButton,
} from "./FilterControls";

export type AppliedFilterBadge = {
  key: string;
  label: string;
  onRemove?: () => void;
};

export function ListFilterToolbar({
  activeCount = 0,
  appliedBadges = [],
  appliedKeyword = "",
  checkboxFilters,
  children,
  keyword = "",
  leadingControls,
  loading = false,
  searchLabel = "키워드",
  searchPlaceholder = "검색",
  settingsControl,
  showSearch = true,
  onClearKeyword,
  onKeywordChange,
  onReset,
  onResetFilters,
  onSearch,
}: {
  activeCount?: number;
  appliedBadges?: readonly AppliedFilterBadge[];
  appliedKeyword?: string;
  checkboxFilters?: ReactNode;
  children: ReactNode;
  keyword?: string;
  leadingControls?: ReactNode;
  loading?: boolean;
  searchLabel?: string;
  searchPlaceholder?: string;
  settingsControl?: ReactNode;
  showSearch?: boolean;
  onClearKeyword?: () => void;
  onKeywordChange?: (keyword: string) => void;
  onReset: () => void;
  onResetFilters: () => void;
  onSearch: () => void;
}) {
  const [open, setOpen] = useState(false);
  const filterId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const hasAppliedSearch = Boolean(appliedKeyword.trim());
  // Phones: a bottom sheet, which has its own focus, outside tap and back press.
  const sheet = useMobileLayout() === true;
  const panelOpen = open && !sheet;
  // The search box, the filter and the list settings are one box.
  const joined = showSearch && onKeywordChange != null;
  useBackLayer(panelOpen, close);

  useEffect(() => {
    if (!panelOpen) return;
    panelRef.current
      ?.querySelector<HTMLElement>("button, input, select")
      ?.focus();
    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      )
        setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [panelOpen]);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    // In the header of a wide `DataTable` its rows take their place on the line of the title.
    <div className="flex flex-col gap-2 list-line:contents">
      <div className="relative flex min-w-0 items-center max-lg:flex-wrap list-line:order-1 list-line:flex-1">
        {leadingControls ? (
          <div
            className={cn(
              "min-w-0 lg:mr-2",
              joined ? "max-lg:mb-2.5 max-lg:basis-full" : "max-lg:flex-1",
            )}
          >
            {leadingControls}
          </div>
        ) : null}
        {showSearch && onKeywordChange ? (
          <form
            className="group/search relative flex min-w-0 flex-1 items-center max-lg:min-w-40"
            onSubmit={(event) => {
              event.preventDefault();
              onSearch();
            }}
          >
            <div ref={searchRef} className="relative min-w-0 flex-1">
              <FilterInput
                className={cn(
                  "relative rounded-r-none pl-3 focus-visible:z-1 max-lg:h-11 max-lg:text-base max-lg:placeholder:text-[0.9375rem] lg:pr-16 lg:pl-2.5",
                  keyword || appliedKeyword ? "max-lg:pr-10" : "max-lg:pr-1",
                )}
                hideLabel
                label={searchLabel}
                placeholder={searchPlaceholder}
                value={keyword}
                onChange={onKeywordChange}
              />
              {onClearKeyword &&
              (keyword.length > 0 || appliedKeyword.length > 0) ? (
                <button
                  aria-label="검색어 조건 해제"
                  className="absolute top-1/2 right-1 z-2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-neutral hover:bg-panel focus-visible:outline-2 focus-visible:outline-primary-strong lg:right-8.5 lg:h-7 lg:w-7"
                  type="button"
                  onClick={() => {
                    onClearKeyword();
                    searchRef.current?.querySelector("input")?.focus();
                  }}
                >
                  <X
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.8}
                  />
                </button>
              ) : null}
            </div>
            <FilterSearchButton
              className={cn(
                "shrink-0 border border-input bg-white px-0 text-foreground-subtle hover:bg-panel max-lg:-ml-px max-lg:h-11 max-lg:w-11 max-lg:rounded-none lg:absolute lg:top-0.5 lg:right-0.5 lg:z-2 lg:mt-0 lg:h-7 lg:border-0",
                hasAppliedSearch &&
                  "max-lg:bg-secondary max-lg:text-primary-strong",
              )}
              disabled={loading}
              iconOnly
              label="검색"
            />
          </form>
        ) : (
          <div className="lg:flex-1" />
        )}
        <div
          ref={rootRef}
          className={cn(
            "shrink-0",
            joined ? "-ml-px" : "max-lg:ml-auto max-lg:pl-2",
          )}
          onBlur={(event) => {
            if (
              panelOpen &&
              event.relatedTarget instanceof Node &&
              !event.currentTarget.contains(event.relatedTarget)
            )
              setOpen(false);
          }}
          onKeyDown={(event) => {
            if (panelOpen && event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close();
            }
          }}
        >
          <button
            ref={triggerRef}
            aria-controls={panelOpen ? `${filterId}-panel` : undefined}
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label={`필터 선택${activeCount > 0 ? `, ${activeCount}개 적용` : ""}`}
            className={cn(
              "relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-input bg-white text-foreground-subtle hover:bg-panel focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-primary-strong max-lg:size-11",
              joined && "rounded-l-none",
              settingsControl && "rounded-r-none",
              activeCount > 0 && "w-auto gap-1 bg-accent px-2 max-lg:w-auto",
            )}
            title="필터"
            type="button"
            onClick={() => setOpen((value) => !value)}
          >
            <Funnel aria-hidden="true" className="h-4 w-4" strokeWidth={1.8} />
            {activeCount > 0 ? (
              <span className="text-meta font-semibold text-foreground-subtle">
                {activeCount}
              </span>
            ) : null}
          </button>
          {panelOpen ? (
            <div
              ref={panelRef}
              aria-labelledby={`${filterId}-title`}
              id={`${filterId}-panel`}
              role="dialog"
              tabIndex={-1}
              className={cn(
                "absolute top-9 right-0 z-30 flex max-h-[calc(100dvh-8rem)] w-100 flex-col overflow-hidden rounded-sm border border-input bg-white shadow-lg",
                // On the line of the title there is room over the title, not only over this row.
                "max-w-full list-line:max-w-none",
              )}
            >
              <header className="shrink-0 px-4 pt-2.5 pb-0.5">
                <h3
                  className="text-sm font-semibold text-foreground"
                  id={`${filterId}-title`}
                >
                  필터
                </h3>
              </header>
              <form
                className="flex min-h-0 flex-col"
                onSubmit={(event) => {
                  event.preventDefault();
                  onSearch();
                  close();
                }}
              >
                <div className="min-h-0 overflow-y-auto px-4 pb-1.5">
                  {children}
                  {checkboxFilters ? (
                    <div className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 pl-23 text-sm">
                      {checkboxFilters}
                    </div>
                  ) : null}
                </div>
                <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-4 py-2">
                  <FilterResetButton
                    className="lg:mt-0"
                    label="조건 초기화"
                    onClick={onResetFilters}
                  />
                  <button
                    className="h-8 rounded-sm bg-primary px-3 text-sm text-white hover:bg-primary-strong disabled:opacity-60"
                    disabled={loading}
                    type="submit"
                  >
                    필터 적용
                  </button>
                </footer>
              </form>
            </div>
          ) : null}
        </div>
        {settingsControl ? (
          <div className="-ml-px [&>div>button]:rounded-l-none">
            {settingsControl}
          </div>
        ) : null}
      </div>
      {sheet ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <SheetContent
            aria-describedby={undefined}
            title="필터"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              triggerRef.current?.focus();
            }}
          >
            <form
              className="flex flex-col gap-4 *:shrink-0"
              onSubmit={(event) => {
                event.preventDefault();
                onSearch();
                setOpen(false);
              }}
            >
              {children}
              {checkboxFilters ? (
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {checkboxFilters}
                </div>
              ) : null}
              <SheetActions className="grid grid-cols-[1fr_2fr] gap-2">
                <button
                  className="h-12 rounded-md border border-input bg-white text-base"
                  type="button"
                  onClick={onResetFilters}
                >
                  초기화
                </button>
                <button
                  className="h-12 rounded-md bg-primary text-base text-white disabled:opacity-60"
                  disabled={loading}
                  type="submit"
                >
                  필터 적용
                </button>
              </SheetActions>
            </form>
          </SheetContent>
        </Dialog>
      ) : null}
      <AppliedFilterBadges badges={appliedBadges} onReset={onReset} />
    </div>
  );
}

/** 적용된 필터 배지와 전체 초기화. 필터 막대와 휴대폰 조건 요약이 함께 쓴다. */
export function AppliedFilterBadges({
  badges,
  onReset,
}: {
  badges: readonly AppliedFilterBadge[];
  onReset: () => void;
}) {
  if (badges.length === 0) return null;
  return (
    <div
      aria-label="적용된 필터"
      role="group"
      // Phones: every condition shows, wrapped, with the reset after the last one.
      className="flex min-w-0 items-center gap-2 max-lg:flex-wrap max-lg:gap-1.5 list-line:order-3 list-line:basis-full"
    >
      <ul
        aria-label="적용된 필터"
        className="flex min-w-0 flex-1 [scrollbar-width:thin] items-center gap-1.5 overflow-x-auto max-lg:contents"
      >
        {badges.map((badge) => (
          <li
            className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-input bg-white px-2 py-1 text-sm whitespace-nowrap text-foreground-subtle max-lg:min-h-9 max-lg:max-w-full max-lg:shrink max-lg:whitespace-normal lg:h-8 lg:gap-0 lg:py-0 lg:pr-0.5 lg:pl-2.5 lg:text-sm"
            key={badge.key}
          >
            {badge.label}
            {badge.onRemove ? (
              <button
                aria-label={`${badge.label} 조건 해제`}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-panel focus-visible:outline-2 focus-visible:outline-primary-strong max-lg:-my-1 max-lg:-mr-2 max-lg:size-8 lg:size-7"
                type="button"
                onClick={badge.onRemove}
              >
                <X aria-hidden="true" className="h-3 w-3" strokeWidth={1.8} />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <FilterResetButton
        className="shrink-0 lg:mt-0"
        label="전체 초기화"
        onClick={onReset}
      />
    </div>
  );
}
