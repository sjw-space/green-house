import { useRef, useState } from "react";
import { LoaderCircle, Maximize2 } from "lucide-react";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Button } from "@/shared/ui/primitives/button";
import {
  PhotoEntryNotes,
  PhotoFigureImage,
  photoDataUrl,
} from "./PhotoRegistrationParts";
import { PhotoZoomDialog } from "./SalesSlipPhotoViewer";
import type {
  PhotoEntry,
  PhotoRegistrationScreen,
} from "./usePhotoRegistrationScreen";

/** The photo of one slip, beside what was read from it. */
export function PhotoDocumentPane({
  screen,
  entry,
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
}) {
  const { photos, parent } = screen;
  const [view, setView] = useState<"crop" | "original">("crop");
  const [zoomed, setZoomed] = useState(false);
  const zoomRef = useRef<HTMLButtonElement>(null);
  const shown = view === "original" && parent ? parent : entry;
  const reading = entry.read === "reading";
  return (
    <section
      aria-label="선택한 전표 사진"
      className="table-scroll @container relative col-start-2 row-start-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain pr-5 pb-3 pl-3 xl:pr-6 xl:pl-4"
    >
      <div className="flex h-14 items-center justify-between gap-2">
        <SegmentedControl
          label="볼 사진"
          value={view}
          options={[
            {
              value: "crop",
              label: (
                <>
                  <span className="@max-[14.5rem]:sr-only">잘라낸 </span>전표
                </>
              ),
            },
            { value: "original", label: "원본" },
          ]}
          onChange={setView}
        />
        <Button
          ref={zoomRef}
          variant="outline"
          className="@max-[20.5rem]:px-2"
          onClick={() => setZoomed(true)}
        >
          <Maximize2
            className="size-3.5 @max-[20.5rem]:hidden"
            aria-hidden="true"
          />
          크게 보기
        </Button>
      </div>
      <PhotoFigureImage
        screen={screen}
        entry={shown}
        current={entry.id}
        tags
        maxHeight="200vh"
        className="h-auto w-full rounded-sm border border-border bg-muted"
        onOpen={() => setZoomed(true)}
      />
      <PhotoEntryNotes entry={entry} fileName />
      <div className="mt-3 flex flex-wrap gap-2 @max-[20.5rem]:gap-1.5">
        <Button
          variant="outline"
          className="@max-[20.5rem]:px-1.5"
          disabled={screen.isLocked(entry)}
          onClick={() => screen.openRegionEditor(entry.id)}
        >
          <span>
            <span className="@max-[20.5rem]:sr-only">전표 </span>영역 수정
          </span>
        </Button>
        <Button
          variant={entry.read === "ready" || reading ? "outline" : "default"}
          className="@max-[20.5rem]:px-1.5"
          disabled={
            photos.busy !== null ||
            photos.reading !== null ||
            screen.cannotRemove
          }
          onClick={() => void screen.extractSelectedDocument()}
        >
          {reading ? (
            <LoaderCircle
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : null}
          {reading
            ? "읽는 중"
            : entry.read === "ready"
              ? "다시 읽어 입력"
              : "사진 읽어 입력"}
        </Button>
        <Button
          variant="outline"
          className="@max-[20.5rem]:px-1.5"
          disabled={photos.busy !== null || screen.cannotRemove}
          onClick={photos.removeSelected}
        >
          사진 제거
        </Button>
      </div>
      {zoomed ? (
        <PhotoZoomDialog
          key={shown.id}
          src={photoDataUrl(shown)}
          alt={shown.parentId ? "잘라낸 전표 사진" : "전표 사진 원본"}
          title="전표 사진"
          onClose={() => setZoomed(false)}
          onReturnFocus={() => zoomRef.current?.focus()}
        />
      ) : null}
    </section>
  );
}
