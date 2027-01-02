"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Expand } from "lucide-react";
import { PhotoZoomDialog } from "./PhotoZoomDialog";

export function SalesSlipPhotoViewer({
  src,
  alt,
  title = "전표 사진",
  back,
  className,
  width = 900,
  height = 1200,
  onLoad,
  onOpen,
  marked = !onOpen,
}: {
  src: string;
  alt: string;
  title?: string;
  /** The screen it is on, for `‹` on phones. Inside a window: that window. */
  back?: string;
  className?: string;
  width?: number;
  height?: number;
  onLoad?: (width: number, height: number) => void;
  /** When the screen has the `PhotoZoomDialog` itself. */
  onOpen?: () => void;
  /** Says 크게 보기 in the corner. Not needed beside a button that does. */
  marked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={opener}
        type="button"
        aria-label={`${alt} 크게 보기`}
        aria-haspopup="dialog"
        onClick={onOpen ?? (() => setOpen(true))}
        className="group relative block w-full cursor-zoom-in rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          unoptimized
          onLoad={(event) =>
            onLoad?.(
              event.currentTarget.naturalWidth,
              event.currentTarget.naturalHeight,
            )
          }
          className={className}
        />
        {marked && (
          <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded bg-black/65 px-2 py-1 text-xs font-semibold text-white">
            <Expand className="h-3.5 w-3.5" aria-hidden="true" /> 크게 보기
          </span>
        )}
      </button>
      {open ? (
        <PhotoZoomDialog
          src={src}
          alt={alt}
          title={title}
          back={back}
          onClose={() => setOpen(false)}
          onReturnFocus={() => opener.current?.focus()}
        />
      ) : null}
    </>
  );
}
