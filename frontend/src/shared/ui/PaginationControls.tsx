"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { pageItems, pageSlots } from "@/shared/lib/pageRange";

type PaginationControlsProps = {
  pageCount: number;
  pageIndex: number;
  pageSize?: number;
  pageSizeOptions?: number[];
  previousLabel?: string;
  nextLabel?: string;
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
};

export function PaginationControls({
  pageCount,
  pageIndex,
  pageSize,
  pageSizeOptions,
  previousLabel = "이전",
  nextLabel = "다음",
  onPageChange,
  onPageSizeChange,
}: PaginationControlsProps) {
  const normalizedPageCount = Math.max(0, Math.floor(pageCount));
  const normalizedPageIndex = Math.max(
    0,
    Math.min(pageIndex, normalizedPageCount - 1),
  );
  const navRef = useRef<HTMLElement>(null);
  const width = useElementWidth(navRef);
  const items =
    normalizedPageCount > 0
      ? pageItems(
          normalizedPageCount,
          normalizedPageIndex,
          width == null ? 5 : pageSlots(width, normalizedPageCount),
        )
      : [];
  const edgeButton =
    "inline-flex h-8 min-w-11 shrink-0 items-center justify-center rounded border border-input px-2 text-xs text-foreground-subtle hover:bg-panel disabled:pointer-events-none disabled:opacity-40 lg:border-transparent lg:text-sm";

  return (
    <div className="flex w-full items-center gap-3">
      <nav ref={navRef} aria-label="페이지" className="min-w-0 flex-1">
        {normalizedPageCount > 0 ? (
          <div className="flex w-full items-center gap-1 lg:justify-center">
            <button
              type="button"
              className={edgeButton}
              disabled={normalizedPageIndex === 0}
              onClick={() => onPageChange(normalizedPageIndex - 1)}
            >
              {previousLabel}
            </button>
            {items.length === 1 && normalizedPageCount > 1 ? (
              <p className="min-w-0 flex-1 text-center text-xs font-semibold text-foreground-subtle tabular-nums lg:flex lg:h-8 lg:flex-none lg:items-center lg:border-b-2 lg:border-foreground lg:px-1 lg:text-sm lg:text-foreground">
                {normalizedPageIndex + 1} / {normalizedPageCount}
              </p>
            ) : (
              <ol className="flex min-w-0 flex-1 items-center justify-center gap-1 lg:flex-none">
                {items.map((item) =>
                  typeof item === "number" ? (
                    <li key={item} className="shrink-0">
                      <button
                        type="button"
                        aria-label={`${item + 1}페이지`}
                        aria-current={
                          item === normalizedPageIndex ? "page" : undefined
                        }
                        className={`inline-flex h-8 min-w-8 items-center justify-center rounded border px-2 text-xs tabular-nums lg:rounded-none lg:border-x-0 lg:border-t-0 lg:border-b-2 lg:text-sm ${
                          item === normalizedPageIndex
                            ? "border-primary bg-primary font-semibold text-white lg:border-foreground lg:bg-transparent lg:text-foreground"
                            : "border-input text-foreground-subtle hover:bg-panel lg:border-transparent"
                        }`}
                        onClick={() => {
                          if (item !== normalizedPageIndex) onPageChange(item);
                        }}
                      >
                        {item + 1}
                      </button>
                    </li>
                  ) : (
                    <li
                      key={item}
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center text-xs text-muted-foreground lg:text-sm"
                    >
                      …
                    </li>
                  ),
                )}
              </ol>
            )}
            <button
              type="button"
              className={edgeButton}
              disabled={normalizedPageIndex >= normalizedPageCount - 1}
              onClick={() => onPageChange(normalizedPageIndex + 1)}
            >
              {nextLabel}
            </button>
          </div>
        ) : null}
      </nav>

      {pageSize && pageSizeOptions && onPageSizeChange ? (
        <label className="inline-flex shrink-0 items-center gap-2 rounded-sm border border-input px-3 py-2 text-xs text-foreground-subtle lg:h-8 lg:py-0 lg:text-sm">
          <span>페이지당</span>
          <select
            className="bg-white outline-none"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}개
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}

function useElementWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // The buttons grow with the text-size setting, so count the width in default-size pixels.
    const measure = (pixels: number) =>
      setWidth(
        Math.floor(
          (pixels * 16) /
            parseFloat(getComputedStyle(document.documentElement).fontSize),
        ),
      );
    measure(element.clientWidth);
    const observer = new ResizeObserver(([entry]) =>
      measure(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}
