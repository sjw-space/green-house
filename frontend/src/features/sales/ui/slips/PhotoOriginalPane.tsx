import { useRef, useState } from "react";
import Image from "next/image";
import { Maximize2 } from "lucide-react";
import { Button } from "@/shared/ui/primitives/button";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { PhotoStatusText } from "./PhotoRegistrationList";
import {
  PhotoEntryNotes,
  PhotoFigureImage,
  photoDataUrl,
} from "./PhotoRegistrationParts";
import { PhotoZoomDialog } from "./PhotoZoomDialog";
import type {
  PhotoEntry,
  PhotoRegistrationScreen,
} from "./usePhotoRegistrationScreen";

/** An original: where its slips are, and the slips cut out of it. */
export function PhotoOriginalPane({
  screen,
  entry,
  nameOf,
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
  nameOf: (entry: PhotoEntry) => string;
}) {
  const { photos, children } = screen;
  const [zoomed, setZoomed] = useState(false);
  const zoomRef = useRef<HTMLButtonElement>(null);
  const busy = photos.busy !== null;
  return (
    <section
      aria-label="선택한 원본 사진"
      className="table-scroll relative col-span-2 col-start-2 row-start-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain px-4 pb-4"
    >
      <div className="flex min-h-14 flex-wrap items-center gap-2 py-2">
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          {entry.photo.fileName}
        </h3>
        <label className="flex items-center gap-2 text-meta text-muted-foreground">
          회전
          <NativeSelect
            drawn
            aria-label="전표 자동 찾기 시 사진 회전"
            className="h-8 w-36 text-sm"
            value={screen.rotations[entry.id] ?? -1}
            disabled={busy}
            onChange={(event) =>
              screen.setRotation(entry.id, Number(event.target.value))
            }
          >
            <option value={-1}>자동</option>
            {[0, 90, 180, 270].map((degrees) => (
              <option key={degrees} value={degrees}>
                {degrees}° 시계 방향
              </option>
            ))}
          </NativeSelect>
        </label>
        <Button
          variant="outline"
          disabled={busy || screen.cannotRemove}
          onClick={() => void screen.detectSelectedRegions()}
        >
          {screen.processingPhotoIds.includes(entry.id) && !screen.regionEditor
            ? "전표 찾는 중…"
            : "전표 자동 찾기"}
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => screen.openRegionEditor()}
        >
          {children.length ? "전표 영역 수정" : "직접 영역 선택"}
        </Button>
        <Button
          variant="outline"
          disabled={busy || screen.cannotRemove}
          onClick={photos.removeSelected}
        >
          사진 제거
        </Button>
        <Button ref={zoomRef} variant="outline" onClick={() => setZoomed(true)}>
          <Maximize2 className="size-3.5" aria-hidden="true" />
          크게 보기
        </Button>
      </div>
      <div
        className={
          children.length
            ? "grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4"
            : undefined
        }
      >
        <div>
          <PhotoFigureImage
            screen={screen}
            entry={entry}
            tags
            maxHeight="100dvh - 17rem"
            onOpen={() => setZoomed(true)}
          />
          <p className="mt-2.5 text-meta break-keep text-muted-foreground">
            {children.length
              ? "영역이 맞지 않으면 전표 영역 수정으로 조정하세요. 전표를 누르면 입력 내용을 봅니다."
              : "자동 입력을 누르면 전표를 찾아 내용을 입력합니다. 직접 영역 선택으로 전표 영역을 먼저 지정할 수도 있습니다."}
          </p>
          <PhotoEntryNotes entry={entry} />
        </div>
        {children.length ? (
          <ol className="space-y-3">
            {children.map((child, index) => (
              <li key={child.id}>
                <button
                  type="button"
                  disabled={screen.blocking}
                  className="block w-full rounded-sm text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
                  onClick={() => photos.setSelectedId(child.id)}
                >
                  <span className="flex h-6.5 items-center gap-2 text-sm text-foreground">
                    <span className="font-semibold">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {nameOf(child)}
                    </span>
                    <PhotoStatusText screen={screen} entry={child} />
                  </span>
                  <Image
                    src={photoDataUrl(child)}
                    alt=""
                    width={600}
                    height={400}
                    unoptimized
                    className="h-auto max-h-56 w-full rounded-sm border border-border bg-panel object-contain"
                  />
                </button>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
      {zoomed ? (
        <PhotoZoomDialog
          src={photoDataUrl(entry)}
          alt="전표 사진 원본"
          title="전표 사진"
          onClose={() => setZoomed(false)}
          onReturnFocus={() => zoomRef.current?.focus()}
        />
      ) : null}
    </section>
  );
}
