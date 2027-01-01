import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Check } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { folderTabClass } from "@/shared/ui/FilterTabs";

export type WorkRecordNavigationItem = {
  key: string;
  label: string;
  completed: boolean;
};

export function WorkRecordVarietyNavigation({
  activeKey,
  items,
  onSelect,
}: {
  activeKey: string;
  items: WorkRecordNavigationItem[];
  onSelect: (key: string) => void;
}) {
  const dragState = useRef({
    pointerId: -1,
    startScrollLeft: 0,
    startX: 0,
  });
  const suppressClick = useRef(false);

  function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    dragState.current = {
      pointerId: event.pointerId,
      startScrollLeft: event.currentTarget.scrollLeft,
      startX: event.clientX,
    };
    suppressClick.current = false;
  }

  function drag(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragState.current.pointerId !== event.pointerId) return;
    const distance = event.clientX - dragState.current.startX;
    if (Math.abs(distance) > 4 && !suppressClick.current) {
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    event.currentTarget.scrollLeft =
      dragState.current.startScrollLeft - distance;
  }

  function stopDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragState.current.pointerId !== event.pointerId) return;
    const dragged = suppressClick.current;
    dragState.current.pointerId = -1;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (dragged) {
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }
  }

  return (
    <div
      data-folder-tabs
      className="scrollbar-hidden -mb-px flex min-w-0 flex-1 cursor-grab flex-nowrap gap-1 overflow-x-auto overscroll-x-contain select-none active:cursor-grabbing"
      onPointerCancel={stopDrag}
      onPointerDown={startDrag}
      onPointerMove={drag}
      onPointerUp={stopDrag}
    >
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <button
            className={cn(
              folderTabClass(active),
              "mb-0 inline-flex items-center gap-1.5",
            )}
            aria-pressed={active}
            key={item.key}
            style={{ WebkitTapHighlightColor: "transparent" }}
            type="button"
            onClick={() => {
              if (suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              onSelect(item.key);
            }}
          >
            {item.completed ? (
              <>
                <Check className="size-4 text-primary" aria-hidden="true" />
                <span className="sr-only">입력함</span>
              </>
            ) : null}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
