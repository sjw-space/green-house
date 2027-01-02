"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import {
  DialogTitleBar,
  phoneScreenBarClassName,
} from "@/shared/ui/DialogFrame";
import { Button } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
} from "@/shared/ui/primitives/dialog";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { usePhotoZoom } from "./usePhotoZoom";

/**
 * A photo in a window of its own, opened at a width to read it. What changes the photo (`switcher`,
 * `pages`) belongs to the screen, which keeps the window open while the next photo loads.
 */
export function PhotoZoomDialog({
  src,
  alt = "",
  title,
  back,
  status,
  switcher,
  pages,
  caption,
  onClose,
  onReturnFocus,
}: {
  /** Without it the window shows `status`. */
  src?: string;
  alt?: string;
  title: string;
  /** The screen it was opened from, for `‹` on phones. Inside a window: that window. */
  back?: string;
  status?: ReactNode;
  /** Picks another paper. */
  switcher?: ReactNode;
  /** Turns the pages of the paper. */
  pages?: ReactNode;
  /** Where to look on the photo. */
  caption?: ReactNode;
  onClose: () => void;
  onReturnFocus: () => void;
}) {
  const mobile = useMobileLayout();
  const [loaded, setLoaded] = useState<{ src: string; ratio: number }>();
  const [failedSrc, setFailedSrc] = useState<string>();
  const shown = src != null && loaded?.src === src;
  const { attachArea, image, areaEvents, ...zoom } = usePhotoZoom({
    ratio: loaded?.ratio ?? null,
    margin: mobile ? 0 : 12,
  });
  const { toTop, width, size } = zoom;
  useLayoutEffect(toTop, [src, toTop]);
  const { focus } = zoom;
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // A button that turns off when pressed, as on the last page, loses the focus and the keys with it.
    const active = document.activeElement;
    if (!content.current?.contains(active) || active?.matches(":disabled"))
      focus();
  });

  const zoomButtons = (
    <div
      role="group"
      aria-label="사진 확대·축소"
      className="flex shrink-0 gap-2 lg:gap-0"
    >
      <Button
        variant="outline"
        size="icon-sm"
        aria-label="축소"
        className="max-lg:size-11 lg:w-9 lg:rounded-r-none"
        disabled={!shown || !zoom.canShrink}
        onClick={zoom.shrink}
      >
        <Minus aria-hidden="true" className="size-4 max-lg:size-5" />
      </Button>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label="확대"
        className="max-lg:size-11 lg:-ml-px lg:w-9 lg:rounded-l-none"
        disabled={!shown || !zoom.canEnlarge}
        onClick={zoom.enlarge}
      >
        <Plus aria-hidden="true" className="size-4 max-lg:size-5" />
      </Button>
    </div>
  );

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        ref={content}
        showCloseButton={false}
        className="flex h-[calc(100dvh-2rem)] max-w-[90rem] flex-col overflow-hidden rounded-sm border border-input bg-white"
        phoneScreen={{ title, back, className: phoneScreenBarClassName }}
        onOpenAutoFocus={(event) => {
          // So that the arrow keys move the photo at once.
          event.preventDefault();
          zoom.focus();
        }}
        onKeyDown={(event) => {
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          if (event.key === "+" || event.key === "=") zoom.enlarge();
          else if (event.key === "-") zoom.shrink();
          else if (event.key === "0") zoom.show("width");
          else return;
          event.preventDefault();
        }}
        onEscapeKeyDown={(event) => event.stopPropagation()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <DialogTitleBar title={title} />
        <DialogDescription className="sr-only">
          끌거나 방향키로 움직입니다. 두 번 누르면 그 자리가 커집니다. 키보드는
          + 확대, - 축소, 0 너비 맞춤입니다.
        </DialogDescription>
        {mobile ? (
          <div className="flex min-h-9 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-subtle px-3 py-1.5 text-sm text-label">
            {switcher}
            {caption && (
              <span className="text-foreground tabular-nums">{caption}</span>
            )}
            <span>두 번 누르면 그 자리가 커집니다.</span>
          </div>
        ) : (
          <div className="flex h-12 shrink-0 items-center gap-4 border-b border-border px-4 whitespace-nowrap">
            {switcher}
            {pages}
            {caption && (
              <span className="min-w-0 truncate text-meta tabular-nums">
                {caption}
              </span>
            )}
            <div className="ml-auto flex shrink-0 items-center gap-3">
              <span className="text-meta text-label max-xl:hidden">
                끌어서 이동 · 두 번 누르면 그 자리 확대
              </span>
              <SegmentedControl<"whole" | "width" | "other">
                label="사진 크기"
                value={typeof size === "number" ? "other" : size}
                options={[
                  { value: "whole", label: "전체" },
                  { value: "width", label: "너비 맞춤" },
                ]}
                disabled={!shown}
                onChange={(next) => {
                  if (next !== "other") zoom.show(next);
                }}
              />
              {zoomButtons}
            </div>
          </div>
        )}
        <div
          ref={attachArea}
          tabIndex={0}
          role="region"
          aria-label="크게 본 사진"
          className={cn(
            "relative min-h-0 flex-1 touch-pan-x touch-pan-y overflow-auto overscroll-contain bg-muted select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
            !mobile && "table-scroll [scrollbar-gutter:stable]",
            shown && "cursor-grab active:cursor-grabbing",
          )}
          {...areaEvents}
        >
          {src != null && (
            <div
              className={cn(
                "flex min-h-full w-fit min-w-full lg:p-[12px]",
                !shown && "invisible absolute",
              )}
            >
              <Image
                ref={image}
                src={src}
                alt={alt}
                width={1600}
                height={1600}
                unoptimized
                draggable={false}
                onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
                  setLoaded({ src, ratio: naturalWidth / naturalHeight })
                }
                onError={() => setFailedSrc(src)}
                className="m-auto block max-w-none bg-white shadow-sm max-lg:mt-0"
                style={{
                  width: width ?? undefined,
                  height: width && loaded ? width / loaded.ratio : undefined,
                }}
              />
            </div>
          )}
          {shown ? null : (
            <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm">
              {src == null ? (
                status
              ) : failedSrc === src ? (
                <p role="alert">
                  사진을 불러오지 못했습니다. 창을 닫고 다시 열어 주세요.
                </p>
              ) : (
                <p role="status">사진을 불러오는 중입니다.</p>
              )}
            </div>
          )}
        </div>
        {mobile && (
          <div className="flex shrink-0 items-center gap-2 border-t border-border bg-white px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
            <Button
              variant="outline"
              className="h-11 px-3 text-base"
              disabled={!shown || size === "width"}
              onClick={() => zoom.show("width")}
            >
              처음 크기
            </Button>
            <div className="mx-auto [&_button]:size-11">{pages}</div>
            {zoomButtons}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
