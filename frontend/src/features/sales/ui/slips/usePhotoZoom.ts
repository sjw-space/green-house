import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  photoSizeOf,
  photoWidths,
  pressedTwiceSize,
  shownPhotoWidth,
  type PhotoSize,
} from "../../lib/photoZoom";

const STEP = 1.3;
/** A press that moved further than this was a drag. */
const DRAG_PX = 4;
const PRESS_TWICE_MS = 350;
const PRESS_TWICE_PX = 30;

type Point = { clientX: number; clientY: number };

/**
 * The size of a photo in an area that scrolls. Moving is the scrolling of the browser (wheel, one
 * finger, arrow keys) and dragging with the mouse. Enlarging keeps what is under the pointer, or in
 * the middle for the buttons, where it is.
 */
export function usePhotoZoom({
  ratio,
  margin,
}: {
  /** Width / height. Null until the photo is there. */
  ratio: number | null;
  /** Around the photo, in px. */
  margin: number;
}) {
  // In state as well: a window puts its content on the page after the first render.
  const area = useRef<HTMLDivElement>(null);
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const attachArea = useCallback((node: HTMLDivElement | null) => {
    area.current = node;
    setElement(node);
  }, []);
  const image = useRef<HTMLImageElement>(null);
  const [view, setView] = useState<{ width: number; height: number }>();
  const [size, setSize] = useState<PhotoSize>("width");
  /** The place on the photo (0–1) to keep at a place of the area (px). */
  const keep = useRef<{ u: number; v: number; x: number; y: number }>(null);

  useLayoutEffect(() => {
    if (!element) return;
    const measure = () =>
      setView({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  const widths =
    view && ratio
      ? photoWidths(
          {
            width: view.width - margin * 2,
            height: view.height - margin * 2,
          },
          ratio,
          parseFloat(getComputedStyle(document.documentElement).fontSize),
        )
      : null;
  const width = widths && shownPhotoWidth(size, widths);

  const resize = (next: PhotoSize, point?: Point) => {
    const box = area.current?.getBoundingClientRect();
    const photo = image.current?.getBoundingClientRect();
    if (!widths || !box || !photo?.width) return;
    if (shownPhotoWidth(next, widths) !== width) {
      const x = point ? point.clientX - box.left : box.width / 2;
      const y = point ? point.clientY - box.top : box.height / 2;
      const part = (value: number) => Math.min(1, Math.max(0, value));
      keep.current = {
        u: part((box.left + x - photo.left) / photo.width),
        v: part((box.top + y - photo.top) / photo.height),
        x,
        y,
      };
    }
    setSize(next);
  };
  const resizeTo = (next: number, point?: Point) => {
    if (widths) resize(photoSizeOf(next, widths), point);
  };

  useLayoutEffect(() => {
    const place = keep.current;
    const element = area.current;
    const photo = image.current?.getBoundingClientRect();
    keep.current = null;
    if (!place || !element || !photo) return;
    const box = element.getBoundingClientRect();
    element.scrollLeft +=
      photo.left + place.u * photo.width - (box.left + place.x);
    element.scrollTop +=
      photo.top + place.v * photo.height - (box.top + place.y);
  }, [width]);

  // React listens to these passively, where the browser would zoom the page as well.
  const latest = useRef({ width, resizeTo });
  useLayoutEffect(() => {
    latest.current = { width, resizeTo };
  });
  useEffect(() => {
    if (!element) return;
    let pinch: { distance: number; width: number } | null = null;
    const distanceOf = ([a, b]: TouchList | Touch[]) =>
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const by = Math.max(-25, Math.min(25, event.deltaY));
      latest.current.resizeTo(
        (latest.current.width ?? 0) * Math.exp(-by / 100),
        event,
      );
    };
    const touchStart = (event: TouchEvent) => {
      pinch =
        event.touches.length === 2 && latest.current.width
          ? {
              distance: distanceOf(event.touches),
              width: latest.current.width,
            }
          : null;
    };
    const touchMove = (event: TouchEvent) => {
      if (!pinch || event.touches.length !== 2) return;
      if (event.cancelable) event.preventDefault();
      const [a, b] = event.touches;
      latest.current.resizeTo(
        (pinch.width * distanceOf(event.touches)) / pinch.distance,
        {
          clientX: (a.clientX + b.clientX) / 2,
          clientY: (a.clientY + b.clientY) / 2,
        },
      );
    };
    element.addEventListener("wheel", wheel, { passive: false });
    element.addEventListener("touchstart", touchStart, { passive: true });
    element.addEventListener("touchmove", touchMove, { passive: false });
    return () => {
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("touchstart", touchStart);
      element.removeEventListener("touchmove", touchMove);
    };
  }, [element]);

  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  }>(null);
  const lastPress = useRef<{ time: number; x: number; y: number }>(null);

  const areaEvents = {
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
      const element = event.currentTarget;
      const box = element.getBoundingClientRect();
      drag.current = null;
      if (
        event.pointerType !== "mouse" ||
        event.button !== 0 ||
        // On a scrollbar.
        event.clientX - box.left >= element.clientWidth ||
        event.clientY - box.top >= element.clientHeight
      )
        return;
      drag.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        left: element.scrollLeft,
        top: element.scrollTop,
        moved: false,
      };
      element.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
      const from = drag.current;
      if (from?.id !== event.pointerId || !event.buttons) return;
      const x = event.clientX - from.x;
      const y = event.clientY - from.y;
      if (Math.hypot(x, y) > DRAG_PX) from.moved = true;
      if (!from.moved) return;
      event.currentTarget.scrollLeft = from.left - x;
      event.currentTarget.scrollTop = from.top - y;
    },
    // Counted here: touch screens do not all send a double click.
    onClick: (event: ReactMouseEvent<HTMLDivElement>) => {
      const last = lastPress.current;
      lastPress.current = null;
      if (drag.current?.moved || !widths) return;
      if (
        last &&
        event.timeStamp - last.time < PRESS_TWICE_MS &&
        Math.hypot(event.clientX - last.x, event.clientY - last.y) <
          PRESS_TWICE_PX
      )
        resize(pressedTwiceSize(size, widths), event);
      else
        lastPress.current = {
          time: event.timeStamp,
          x: event.clientX,
          y: event.clientY,
        };
    },
  };

  return {
    attachArea,
    image,
    areaEvents,
    size,
    /** Null until the photo and the area are measured. */
    width,
    canShrink: widths != null && width! > widths.whole + 1,
    canEnlarge: widths != null && width! < widths.max - 1,
    shrink: () => width && resizeTo(width / STEP),
    enlarge: () => width && resizeTo(width * STEP),
    /** One of the named sizes, from the top. */
    show: (next: "whole" | "width") => {
      area.current?.scrollTo(0, 0);
      setSize(next);
    },
    focus: () => area.current?.focus(),
    toTop: useCallback(() => area.current?.scrollTo(0, 0), []),
  };
}
