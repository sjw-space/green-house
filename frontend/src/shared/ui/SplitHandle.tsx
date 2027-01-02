"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { clampListShare } from "@/shared/lib/listShare";
import { cn } from "@/shared/lib/cn";

const KEY_STEP_PX = 24;
const gripClassName =
  "h-3.5 w-0.5 bg-muted-foreground group-hover:bg-foreground-subtle group-active:bg-primary";

/**
 * The strip between the list and the detail, dragged to share the width between them. It sits in the
 * grid of `TabSplit`, at the left edge of the detail's column. Double-click gives the screen's own
 * widths back.
 */
export function SplitHandle({
  flush,
  share,
  label = "목록과 상세 너비 조절",
  track = 0,
  clamp = clampListShare,
  className,
  onResize,
  onCommit,
}: {
  flush: boolean;
  label?: string;
  /** The column of the grid that is made wider or narrower. The handle stands at its right end. */
  track?: number;
  /** The share of that column, in percent, kept so that there is room for every side. */
  clamp?: (width: number, totalWidth: number, remPx: number) => number;
  className?: string;
  /** Null while the screen uses its own widths. */
  share: number | null;
  onResize: (share: number | null) => void;
  onCommit: (share: number | null) => void;
}) {
  const drag = useRef<{ offset: number; share: number | null } | null>(null);

  function shareAt(handle: HTMLElement, listWidth: number) {
    const grid = handle.parentElement!;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return clamp(listWidth, grid.clientWidth, rem);
  }
  /** Of the list, or of the column given. */
  function listWidth(handle: HTMLElement) {
    const list = getComputedStyle(handle.parentElement!).gridTemplateColumns;
    return parseFloat(list.split(" ")[track]);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      offset: event.clientX - listWidth(event.currentTarget),
      share: null,
    };
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    drag.current.share = shareAt(
      event.currentTarget,
      event.clientX - drag.current.offset,
    );
    onResize(drag.current.share);
  }
  function end() {
    // A press without a move keeps the widths as they are.
    if (drag.current?.share != null) onCommit(drag.current.share);
    drag.current = null;
  }
  function cancel() {
    drag.current = null;
    onResize(null);
  }
  function press(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowLeft: -KEY_STEP_PX, ArrowRight: KEY_STEP_PX }[
      event.key
    ];
    if (!step) return;
    event.preventDefault();
    const handle = event.currentTarget;
    onCommit(shareAt(handle, listWidth(handle) + step));
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={share == null ? undefined : Math.round(share)}
      title="끌어서 너비 조절, 두 번 눌러 처음 너비로"
      className={cn(
        "group absolute inset-y-0 z-1 col-start-2 row-start-1 hidden cursor-col-resize touch-none outline-none select-none lg:block",
        // Fills the gap; for a finger it reaches over the side space of the detail.
        flush ? "-left-2 w-2 pointer-coarse:w-5" : "-left-3 w-3",
        className,
      )}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={cancel}
      onKeyDown={press}
      onDoubleClick={() => onCommit(null)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 left-0 flex items-center justify-center gap-0.5 group-hover:bg-accent group-focus-visible:bg-accent group-active:bg-accent",
          // The list draws the line on its side.
          flush ? "w-2 border-r border-border bg-white" : "w-3",
        )}
      >
        <span className={gripClassName} />
        <span className={gripClassName} />
      </span>
    </div>
  );
}
