"use client";

import {
  Children,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  closeMobileDetail,
  useMobileDetailPanel,
  wasMobileDetailOpenedFromList,
} from "@/shared/lib/mobileDetailPanel";
import { useListShare } from "@/shared/lib/useListShare";
import { cn } from "@/shared/lib/cn";
import { SplitHandle } from "@/shared/ui/SplitHandle";

const defaultColumns = "lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]";
// Below `lg` the single column must not grow with its content, or the list runs off the screen.
const splitGrid =
  "grid min-h-0 min-w-0 flex-1 max-lg:grid-cols-[minmax(0,1fr)] lg:relative";
// The same limits as `MIN_PANE_REM`, for a window narrower than the one it was dragged in.
const resizedColumns =
  "lg:grid-cols-[minmax(22rem,var(--list-share))_minmax(22rem,1fr)]";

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
  resizeKey,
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
  /** Names the screen to let the width be dragged; each device keeps its own. */
  resizeKey?: string;
  /**
   * False when the selection lives only in the screen's state: after a reload or a link the
   * detail would have nothing selected, so the list shows instead.
   */
  selectionInUrl?: boolean;
}) {
  const [savedShare, saveShare] = useListShare(resizeKey);
  const [dragShare, setDragShare] = useState<number | null>(null);
  const share = dragShare ?? savedShare;
  const grid = {
    "data-flush": flush || undefined,
    className: cn(
      splitGrid,
      gap,
      flush && resizeKey && "lg:gap-x-2",
      columns,
      share != null && resizedColumns,
    ),
    style: {
      "--list-share": share == null ? undefined : `${share}%`,
    } as CSSProperties,
  };
  const handle = resizeKey ? (
    <SplitHandle
      flush={flush}
      share={share}
      onResize={setDragShare}
      onCommit={(next) => {
        saveShare(next);
        setDragShare(null);
      }}
    />
  ) : null;
  if (!mobileDetail) {
    return (
      <div {...grid}>
        {children}
        {handle}
      </div>
    );
  }
  return (
    <MobileDetailSplit
      grid={grid}
      handle={handle}
      selectionInUrl={selectionInUrl}
    >
      {children}
    </MobileDetailSplit>
  );
}

function MobileDetailSplit({
  children,
  grid,
  handle,
  selectionInUrl,
}: {
  children: ReactNode;
  grid: {
    "data-flush"?: boolean;
    className: string;
    style: CSSProperties;
  };
  handle: ReactNode;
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
    <div ref={rootRef} {...grid}>
      <div className={open ? "contents max-lg:hidden" : "contents"}>{list}</div>
      <div
        data-mobile-detail=""
        className={open ? "contents" : "contents max-lg:hidden"}
      >
        {rest}
      </div>
      {handle}
    </div>
  );
}

export function TabError({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }

  return (
    <p
      data-slot="tab-error"
      className="rounded-sm border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive"
    >
      {message}
    </p>
  );
}
