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
    "inline-flex h-8 min-w-11 shrink-0 items-center justify-center rounded border border-input px-2 text-xs font-semibold text-foreground-subtle disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="flex w-full items-center gap-3">
      <nav ref={navRef} aria-label="페이지" className="min-w-0 flex-1">
        {normalizedPageCount > 0 ? (
          <div className="flex w-full items-center gap-1">
            <button
              type="button"
              className={edgeButton}
              disabled={normalizedPageIndex === 0}
              onClick={() => onPageChange(normalizedPageIndex - 1)}
            >
              {previousLabel}
            </button>
            {items.length === 1 && normalizedPageCount > 1 ? (
              <p className="min-w-0 flex-1 text-center text-xs font-semibold text-foreground-subtle tabular-nums">
                {normalizedPageIndex + 1} / {normalizedPageCount}
              </p>
            ) : (
              <ol className="flex min-w-0 flex-1 items-center justify-center gap-1">
                {items.map((item) =>
                  typeof item === "number" ? (
                    <li key={item} className="shrink-0">
                      <button
                        type="button"
                        aria-label={`${item + 1}페이지`}
                        aria-current={
                          item === normalizedPageIndex ? "page" : undefined
                        }
                        className={`inline-flex h-8 min-w-8 items-center justify-center rounded border px-2 text-xs tabular-nums ${
                          item === normalizedPageIndex
                            ? "border-primary bg-primary font-bold text-white"
                            : "border-input text-foreground-subtle"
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
                      className="flex h-8 w-8 shrink-0 items-center justify-center text-xs text-muted-foreground"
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
        <label className="inline-flex shrink-0 items-center gap-2 rounded-md border border-border px-3 py-2 text-xs font-semibold text-foreground-subtle">
          <span>페이지당</span>
          <select
            className="bg-white font-bold outline-none"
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
