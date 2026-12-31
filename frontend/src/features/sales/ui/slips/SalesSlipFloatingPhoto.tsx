"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { SalesSlipPhotoViewer } from "./SalesSlipPhotoViewer";

import {
  DEFAULT_PREVIEW_WIDTH,
  PREVIEW_EDGES,
  clampPreviewWidth,
  positionClearOf,
  resizedPreview,
  type PreviewEdge,
} from "../../lib/floatingPreviewSize";

type Position = { x: number; y: number };

const edgeClasses: Record<PreviewEdge, string> = {
  n: "inset-x-3 -top-1 h-3 cursor-ns-resize",
  s: "inset-x-3 -bottom-1 h-3 cursor-ns-resize",
  w: "inset-y-3 -left-1 w-3 cursor-ew-resize",
  e: "inset-y-3 -right-1 w-3 cursor-ew-resize",
  nw: "-top-1.5 -left-1.5 h-5 w-5 cursor-nwse-resize",
  se: "-right-1.5 -bottom-1.5 h-5 w-5 cursor-nwse-resize",
  ne: "-top-1.5 -right-1.5 h-5 w-5 cursor-nesw-resize",
  sw: "-bottom-1.5 -left-1.5 h-5 w-5 cursor-nesw-resize",
};

function clampPosition(
  next: Position,
  area: HTMLDivElement | null,
  photo: HTMLDivElement | null,
): Position {
  if (!area || !photo) return next;
  return {
    x: Math.max(8, Math.min(next.x, area.clientWidth - photo.offsetWidth - 8)),
    y: Math.max(
      8,
      Math.min(next.y, area.clientHeight - photo.offsetHeight - 8),
    ),
  };
}

export function SalesSlipFloatingPhoto({
  src,
  scrollRoot,
  photoArea,
  width,
  onWidthChange,
  avoid,
}: {
  src: string;
  scrollRoot: RefObject<HTMLDivElement | null>;
  photoArea: RefObject<HTMLDivElement | null>;
  /** Width the person chose, or undefined for the first size. */
  width?: number;
  onWidthChange: (width: number) => void;
  /** `data-review-target` of the field being looked at, which must not stay covered. */
  avoid: string | null;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [floating, setFloating] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{
    pointerId: number;
    start: Position;
    origin: Position;
    dragging: boolean;
    target: HTMLElement;
  } | null>(null);
  const frame = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const resizing = useRef<{
    pointerId: number;
    edge: PreviewEdge;
    start: Position;
    origin: Position;
    size: { width: number; height: number };
  } | null>(null);
  const [area, setArea] = useState<{ width: number; height: number }>();
  const shownWidth = clampPreviewWidth(width ?? DEFAULT_PREVIEW_WIDTH, area);

  function resizeTo(
    edge: PreviewEdge,
    origin: Position,
    size: { width: number; height: number },
    dx: number,
    dy: number,
  ) {
    const next = resizedPreview({ edge, origin, size, dx, dy, area });
    onWidthChange(next.width);
    setPosition(next.position);
  }

  function finishGesture() {
    const current = gesture.current;
    gesture.current = null;
    if (current?.target.hasPointerCapture(current.pointerId))
      current.target.releasePointerCapture(current.pointerId);
    setDragging(false);
  }

  useEffect(() => {
    const root = scrollRoot.current;
    const target = photoArea.current;
    if (!root || !target) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const top = entry.rootBounds?.top ?? root.getBoundingClientRect().top;
        setFloating(
          !entry.isIntersecting && entry.boundingClientRect.bottom <= top,
        );
      },
      { root, threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [scrollRoot, photoArea]);

  useLayoutEffect(() => {
    const root = scrollRoot.current;
    const photo = element.current;
    if (!root || !photo) return;
    const resize = () => {
      setArea({ width: root.clientWidth, height: root.clientHeight });
      setPosition((current) =>
        clampPosition(
          current ?? {
            x: 12,
            y: root.clientHeight - photo.offsetHeight - 12,
          },
          root,
          photo,
        ),
      );
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    observer.observe(photo);
    return () => observer.disconnect();
  }, [scrollRoot]);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  // Only when another field is reached: a photo dragged over a field afterwards stays there.
  useEffect(() => {
    const root = scrollRoot.current;
    const photo = element.current;
    if (!floating || !avoid || !root || !photo) return;
    const request = requestAnimationFrame(() => {
      const field = root.querySelector(`[data-review-target="${avoid}"]`);
      if (!field) return;
      const box = field.getBoundingClientRect();
      const origin = root.getBoundingClientRect();
      setPosition((current) =>
        current
          ? positionClearOf(
              current,
              { width: photo.offsetWidth, height: photo.offsetHeight },
              {
                x: box.x - origin.x,
                y: box.y - origin.y,
                width: box.width,
                height: box.height,
              },
              { width: root.clientWidth, height: root.clientHeight },
            )
          : current,
      );
    });
    return () => cancelAnimationFrame(request);
  }, [avoid, floating, scrollRoot]);

  return (
    <div
      ref={element}
      data-floating-document
      aria-hidden={!floating}
      className={`absolute top-0 left-0 z-20 touch-none rounded-md border bg-white p-1.5 shadow-xl select-none ${dragging ? "cursor-grabbing border-primary ring-2 ring-primary/30" : "border-[#cfe0d2]"}`}
      style={{
        width: shownWidth,
        visibility: floating && position ? "visible" : "hidden",
        transform: `translate3d(${position?.x ?? 0}px, ${position?.y ?? 0}px, 0)`,
      }}
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (
          !event.isPrimary ||
          event.button !== 0 ||
          !position ||
          !event.currentTarget.contains(event.target as Node) ||
          (event.target as HTMLElement).closest("[data-resize-edge]")
        )
          return;
        const target =
          (event.target as HTMLElement).closest("button") ??
          event.currentTarget;
        suppressClick.current = false;
        gesture.current = {
          pointerId: event.pointerId,
          start: { x: event.clientX, y: event.clientY },
          origin: position,
          dragging: false,
          target,
        };
        target.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const current = gesture.current;
        if (!current || current.pointerId !== event.pointerId) return;
        const dx = event.clientX - current.start.x;
        const dy = event.clientY - current.start.y;
        if (!current.dragging) {
          if (Math.hypot(dx, dy) <= 4) return;
          current.dragging = true;
          suppressClick.current = true;
          setDragging(true);
        }
        const next = clampPosition(
          {
            x: current.origin.x + dx,
            y: current.origin.y + dy,
          },
          scrollRoot.current,
          element.current,
        );
        if (frame.current !== null) cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          setPosition(next);
          frame.current = null;
        });
      }}
      onPointerUp={finishGesture}
      onPointerCancel={() => {
        suppressClick.current = true;
        finishGesture();
      }}
      onLostPointerCapture={finishGesture}
      onClickCapture={(event) => {
        if (
          !event.currentTarget.contains(event.target as Node) ||
          !event.detail ||
          !suppressClick.current
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      }}
      onKeyDown={(event) => {
        if (!position || !event.currentTarget.contains(event.target as Node))
          return;
        const movement: Record<string, Position> = {
          ArrowLeft: { x: -16, y: 0 },
          ArrowRight: { x: 16, y: 0 },
          ArrowUp: { x: 0, y: -16 },
          ArrowDown: { x: 0, y: 16 },
        };
        const step = movement[event.key];
        if (!step) return;
        event.preventDefault();
        setPosition(
          clampPosition(
            { x: position.x + step.x, y: position.y + step.y },
            scrollRoot.current,
            element.current,
          ),
        );
      }}
    >
      <SalesSlipPhotoViewer
        src={src}
        alt="잘라낸 전표 미리보기"
        width={600}
        height={800}
        className="aspect-square w-full rounded bg-muted object-contain"
      />
      <p className="mt-1 text-center text-[11px] text-[#526158]">
        클릭하여 확대 · 드래그하여 이동 · 테두리로 크기 조절
        <span className="sr-only">키보드 방향키로 위치 이동</span>
      </p>
      {PREVIEW_EDGES.map((edge) => (
        <button
          key={edge}
          type="button"
          data-resize-edge={edge}
          // One handle is enough for the keyboard; the others are for pointers.
          tabIndex={edge === "se" ? 0 : -1}
          aria-hidden={edge === "se" ? undefined : true}
          aria-label={
            edge === "se" ? "미리보기 크기 조절, 방향키로 조절" : undefined
          }
          className={`absolute touch-none rounded-sm focus-visible:bg-primary/40 focus-visible:outline-2 focus-visible:outline-primary ${edgeClasses[edge]}`}
          onPointerDown={(event) => {
            const box = element.current;
            if (!event.isPrimary || event.button !== 0 || !position || !box)
              return;
            resizing.current = {
              pointerId: event.pointerId,
              edge,
              start: { x: event.clientX, y: event.clientY },
              origin: position,
              size: { width: box.offsetWidth, height: box.offsetHeight },
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const current = resizing.current;
            if (!current || current.pointerId !== event.pointerId) return;
            resizeTo(
              current.edge,
              current.origin,
              current.size,
              event.clientX - current.start.x,
              event.clientY - current.start.y,
            );
          }}
          onPointerUp={() => (resizing.current = null)}
          onPointerCancel={() => (resizing.current = null)}
          onLostPointerCapture={() => (resizing.current = null)}
          onKeyDown={(event) => {
            const box = element.current;
            const step = { ArrowRight: 24, ArrowDown: 24 }[event.key]
              ? 24
              : { ArrowLeft: 24, ArrowUp: 24 }[event.key]
                ? -24
                : 0;
            if (!step || !position || !box) return;
            event.preventDefault();
            event.stopPropagation();
            resizeTo(
              "se",
              position,
              { width: box.offsetWidth, height: box.offsetHeight },
              step,
              step,
            );
          }}
        />
      ))}
    </div>
  );
}
