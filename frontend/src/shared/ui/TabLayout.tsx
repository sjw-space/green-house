"use client";

import { Children, useEffect, useRef, type ReactNode } from "react";
import {
  closeMobileDetail,
  useMobileDetailPanel,
  wasMobileDetailOpenedFromList,
} from "@/shared/lib/mobileDetailPanel";

const defaultColumns = "lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]";
// Below `lg` the single column must not grow with its content, or the list runs off the screen.
const splitGrid =
  "grid min-h-0 min-w-0 flex-1 max-lg:grid-cols-[minmax(0,1fr)]";

export function TabLayout({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex h-full min-h-0 flex-col gap-3 ${className}`}>
      {children}
    </div>
  );
}

export function TabStack({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex h-full min-h-0 flex-col gap-3 ${className}`}>
      {children}
    </div>
  );
}

export function TabSplit({
  children,
  columns = defaultColumns,
  flush = false,
  gap = flush ? "max-lg:gap-3" : "gap-3",
  mobileDetail = false,
  selectionInUrl = true,
}: {
  children: ReactNode;
  columns?: string;
  /**
   * Wide screens: no outer space and no frames, only a line between the list and the detail
   * (docs/05-ui-guide.md). `DataTable pageList` and `DetailCard` follow by themselves.
   */
  flush?: boolean;
  gap?: string;
  /**
   * Below 1024px show the list (first child) or the detail (second child), not both. The list's
   * row selection must call `openMobileDetailParam`.
   */
  mobileDetail?: boolean;
  /**
   * False when the selection lives only in the screen's state: after a reload or a link the
   * detail would have nothing selected, so the list shows instead.
   */
  selectionInUrl?: boolean;
}) {
  if (!mobileDetail) {
    return (
      <div
        data-flush={flush || undefined}
        className={`${splitGrid} ${gap} ${columns}`}
      >
        {children}
      </div>
    );
  }
  return (
    <MobileDetailSplit
      columns={columns}
      flush={flush}
      gap={gap}
      selectionInUrl={selectionInUrl}
    >
      {children}
    </MobileDetailSplit>
  );
}

function MobileDetailSplit({
  children,
  columns,
  flush,
  gap,
  selectionInUrl,
}: {
  children: ReactNode;
  columns: string;
  flush: boolean;
  gap: string;
  selectionInUrl: boolean;
}) {
  const { open: detailInUrl } = useMobileDetailPanel();
  const open =
    detailInUrl && (selectionInUrl || wasMobileDetailOpenedFromList());
  const stale = detailInUrl && !open;
  const rootRef = useRef<HTMLDivElement>(null);
  const [list, ...rest] = Children.toArray(children);

  useEffect(() => {
    // Nothing selected to show: drop the flag so the header offers the menu again.
    if (stale) closeMobileDetail();
  }, [stale]);

  useEffect(() => {
    // The page scrolls inside the app shell; start the other pane at its top.
    rootRef.current?.closest(".app-content")?.scrollTo({ top: 0 });
  }, [open]);

  return (
    <div
      ref={rootRef}
      data-flush={flush || undefined}
      className={`${splitGrid} ${gap} ${columns}`}
    >
      <div className={open ? "contents max-lg:hidden" : "contents"}>{list}</div>
      <div
        data-mobile-detail=""
        className={open ? "contents" : "contents max-lg:hidden"}
      >
        {rest}
      </div>
    </div>
  );
}

export function TabError({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }

  return (
    <p className="rounded-md border border-destructive-border bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive">
      {message}
    </p>
  );
}
