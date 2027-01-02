import { useRef, useState } from "react";
import {
  Camera,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { Button } from "@/shared/ui/primitives/button";
import { cn } from "@/shared/lib/cn";
import { useBackLayer } from "@/shared/lib/useBackLayer";
import { CardCell, CardFields, CardRow } from "@/shared/ui/CardFields";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { calculateSalesTotal } from "../../lib/salesForm";
import { usePhotoDocumentNames } from "../slips/usePhotoDocumentNames";
import { PhotoZoomDialog } from "../slips/PhotoZoomDialog";
import {
  PhotoDocumentForm,
  PhotoEntryNotes,
  PhotoFigureImage,
  PhotoFileInputs,
  PhotoRegionEditorHost,
  PhotoRegistrationProgress,
  PhotoSavedNotice,
  PhotoStatusBadge,
  photoDataUrl,
} from "../slips/PhotoRegistrationParts";
import type {
  PhotoEntry,
  PhotoRegistrationScreen,
} from "../slips/usePhotoRegistrationScreen";

/**
 * Phone version of "사진으로 등록": the photo list and one photo at a time,
 * on the same screen state as the desktop dialog (`usePhotoRegistrationScreen`).
 */
export function MobilePhotoRegistration({
  screen,
}: {
  screen: PhotoRegistrationScreen;
}) {
  const [view, setView] = useState<"list" | "detail">("list");
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const photoButtonRef = useRef<HTMLButtonElement>(null);
  const { photos, selected } = screen;
  const detail = view === "detail" && selected ? selected : null;
  useBackLayer(detail != null, () => setView("list"));

  const nameOf = usePhotoDocumentNames(screen.documents);

  function entryTitle(entry: PhotoEntry) {
    return entry.parentId
      ? nameOf(entry)
      : `원본 ${screen.originals.indexOf(entry) + 1}`;
  }

  return (
    <Dialog
      open
      saving={screen.blocking}
      onOpenChange={(open) => {
        if (!open) void screen.requestClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-transparent"
        className="bg-white text-foreground"
        phoneScreen={
          detail
            ? {
                title: (
                  <>
                    {entryTitle(detail)}{" "}
                    <span className="text-sm font-normal text-muted-foreground tabular-nums">
                      {detail.parentId
                        ? `${screen.documents.indexOf(detail) + 1} / ${screen.documents.length}`
                        : null}
                    </span>
                  </>
                ),
                back: "사진 목록",
                onBack: () => setView("list"),
                // The page has no photo: the fields need the room.
                action: detail.parentId ? (
                  <Button
                    ref={photoButtonRef}
                    variant="outline"
                    className="mr-1.5 h-9 px-3"
                    onClick={() => setPhotoOpen(true)}
                  >
                    사진 보기
                  </Button>
                ) : null,
              }
            : { title: "사진으로 등록", back: "전표 목록" }
        }
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          if (detail) setView("list");
          else void screen.requestClose();
        }}
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <DialogTitle className="sr-only">
          {detail ? entryTitle(detail) : "사진으로 등록"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          전표 사진을 추가하고 자동 입력한 뒤 확인해 저장합니다.
        </DialogDescription>
        <div className="shrink-0 border-b border-border px-3 py-1.5 empty:hidden">
          <PhotoRegistrationProgress
            screen={screen}
            stoppable={Boolean(detail) || photos.busy !== "read"}
          />
        </div>
        {detail ? (
          <PhotoDetail
            key={detail.id}
            screen={screen}
            entry={detail}
            onOpenPhoto={() => setPhotoOpen(true)}
            onRemoved={() => setView("list")}
          />
        ) : (
          <>
            <div className="shrink-0 border-b border-border px-3 pt-2.5 pb-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  className="h-11 text-base"
                  disabled={!screen.canAddPhotos}
                  onClick={() => cameraRef.current?.click()}
                >
                  <Camera className="size-5" aria-hidden="true" />
                  사진 촬영
                </Button>
                <Button
                  variant="outline"
                  className="h-11 text-base"
                  disabled={!screen.canAddPhotos}
                  onClick={() => fileRef.current?.click()}
                >
                  <ImagePlus className="size-5" aria-hidden="true" />
                  앨범에서 추가
                </Button>
              </div>
              <p
                role="status"
                className="mt-1.5 text-sm text-muted-foreground tabular-nums"
              >
                원본 {screen.originals.length} / 10장 · 전표{" "}
                {screen.documents.length}건 · 저장{" "}
                {screen.documents.length - screen.remaining}건
              </p>
              {photos.uploadError ? (
                <p
                  role="alert"
                  className="mt-1.5 text-sm whitespace-pre-line text-destructive"
                >
                  {photos.uploadError}
                </p>
              ) : null}
              <PhotoFileInputs
                screen={screen}
                fileRef={fileRef}
                cameraRef={cameraRef}
              />
            </div>
            {photos.entries.length ? (
              <ul
                aria-label="등록할 전표 사진"
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
              >
                {photos.entries.map((entry) => (
                  <li key={entry.id} className="border-b border-border-subtle">
                    <button
                      type="button"
                      disabled={screen.blocking}
                      className={cn(
                        "flex min-h-16 w-full items-center gap-2 py-2.5 pr-2 text-left focus-visible:-outline-offset-2 disabled:opacity-60",
                        entry.parentId
                          ? "pl-7 active:bg-panel"
                          : "bg-panel pl-3",
                      )}
                      onClick={() => {
                        photos.setSelectedId(entry.id);
                        setView("detail");
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL thumbnail */}
                      <img
                        src={photoDataUrl(entry)}
                        alt=""
                        className="size-11 shrink-0 border border-border bg-muted object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block truncate",
                            entry.parentId
                              ? "text-base font-semibold"
                              : "text-[0.9375rem]",
                          )}
                        >
                          {entryTitle(entry)}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground tabular-nums">
                          {documentSummary(entry) ?? entry.photo.fileName}
                        </span>
                      </span>
                      <PhotoStatusBadge screen={screen} entry={entry} />
                      <ChevronRight
                        aria-hidden="true"
                        className="size-5 shrink-0 text-muted-foreground"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 p-5 text-center">
                <p className="text-base font-semibold">
                  전표 사진을 추가하세요.
                </p>
                <p className="text-sm break-keep text-muted-foreground">
                  촬영하거나 여러 사진을 선택할 수 있습니다. JPEG·PNG, 사진당
                  최대 8MB.
                </p>
              </div>
            )}
            <footer className="flex shrink-0 border-t border-border bg-white px-3 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              {photos.busy === "read" ? (
                <Button
                  variant="outline"
                  className="h-12 flex-1 text-base"
                  disabled={photos.cancelling}
                  onClick={() => void photos.cancelReading()}
                >
                  {photos.cancelling ? "중지 중…" : "자동 입력 중지"}
                </Button>
              ) : (
                <Button
                  className="h-12 flex-1 text-base"
                  disabled={!screen.canAutomaticInput}
                  onClick={screen.automaticInput}
                >
                  {photos.busy === "prepare" ? (
                    <LoaderCircle
                      className="h-4 w-4 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  ) : null}
                  자동 입력
                </Button>
              )}
            </footer>
          </>
        )}
        <PhotoRegionEditorHost screen={screen} />
        {detail && photoOpen ? (
          <PhotoZoomDialog
            key={detail.id}
            src={photoDataUrl(detail)}
            alt="등록할 전표 사진"
            title="전표 사진"
            onClose={() => setPhotoOpen(false)}
            onReturnFocus={() => photoButtonRef.current?.focus()}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** What was read from a slip. Nothing before that. */
function documentSummary({ parentId, recognized, form }: PhotoEntry) {
  if (!parentId || !recognized) return null;
  const quantity = form.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0,
  );
  return form.salesType === "AUCTION"
    ? `경매 · ${form.items.length}품목 · ${quantity.toLocaleString()}분`
    : `${form.items.length}품목 · ${calculateSalesTotal(form.items).toLocaleString()}원`;
}

function PhotoDetail({
  screen,
  entry,
  onOpenPhoto,
  onRemoved,
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
  onOpenPhoto: () => void;
  onRemoved: () => void;
}) {
  const { photos } = screen;
  const busy = screen.isLocked(entry);
  const scroll = "min-h-0 flex-1 overflow-y-auto overscroll-contain";
  const unread = entry.read !== "ready";
  const note =
    photos.busy === "read" ? (
      <p
        role="note"
        className="border-b border-border px-3 py-2 text-sm break-keep text-foreground-subtle"
      >
        편집과 저장은 자동 입력이 끝나면 가능합니다.
      </p>
    ) : null;
  const remove = (
    <Button
      variant="destructive-outline"
      className="size-11 px-0"
      aria-label="사진 제거"
      disabled={busy || screen.cannotRemove}
      onClick={async () => {
        await photos.removeSelected();
        onRemoved();
      }}
    >
      <Trash2 className="size-5" aria-hidden="true" />
    </Button>
  );

  if (!entry.parentId)
    return (
      <div className={scroll}>
        {note}
        <section aria-label="선택한 전표 사진" className="px-3 pt-3 pb-4">
          <PhotoFigureImage screen={screen} entry={entry} maxHeight="55dvh" />
          <div className="mt-3 flex gap-2">
            <Button
              variant={screen.children.length ? "outline" : "default"}
              className="h-11 flex-1 px-2 text-base"
              disabled={busy || screen.cannotRemove}
              onClick={() => void screen.detectSelectedRegions()}
            >
              {screen.processingPhotoIds.includes(entry.id) &&
              !screen.regionEditor
                ? "전표 찾는 중…"
                : "전표 자동 찾기"}
            </Button>
            <Button
              variant="outline"
              className="h-11 flex-1 px-2 text-base"
              disabled={busy}
              onClick={() => screen.openRegionEditor()}
            >
              {screen.children.length ? "영역 수정" : "직접 영역 선택"}
            </Button>
            {remove}
          </div>
          <CardFields className="mt-3">
            <CardRow>
              <CardCell as="label" label="회전">
                <NativeSelect
                  aria-label="전표 자동 찾기 시 사진 회전"
                  value={screen.rotations[entry.id] ?? -1}
                  disabled={busy}
                  onChange={(event) =>
                    screen.setRotation(entry.id, Number(event.target.value))
                  }
                >
                  <option value={-1}>자동</option>
                  {[0, 90, 180, 270].map((degrees) => (
                    <option key={degrees} value={degrees}>
                      {degrees}°
                    </option>
                  ))}
                </NativeSelect>
              </CardCell>
            </CardRow>
          </CardFields>
          <p className="mt-2 text-sm break-keep text-muted-foreground">
            {screen.children.length
              ? "전표 영역을 선택했습니다. 사진 목록의 자동 입력을 누르면 내용을 읽어 입력합니다."
              : "자동 입력을 누르면 전표를 찾아 내용을 입력합니다. 직접 영역 선택으로 전표 영역을 먼저 지정할 수도 있습니다."}
          </p>
          <PhotoEntryNotes entry={entry} />
        </section>
      </div>
    );

  const about = (
    <section aria-label="선택한 전표 사진" className="px-3 pt-1 pb-4">
      <PhotoEntryNotes entry={entry} />
      <div className="mt-3 flex gap-2">
        <Button
          variant="outline"
          className="h-11 flex-1 px-2 text-base"
          disabled={busy}
          onClick={() => screen.openRegionEditor(entry.id)}
        >
          영역 수정
        </Button>
        <Button
          variant={unread ? "default" : "outline"}
          className="h-11 flex-1 px-2 text-base"
          disabled={busy || photos.reading !== null || screen.cannotRemove}
          onClick={() => void screen.extractSelectedDocument()}
        >
          {entry.read === "reading"
            ? "읽어 입력 중…"
            : unread
              ? "사진 읽어 입력"
              : "다시 읽어 입력"}
        </Button>
        {remove}
      </div>
    </section>
  );
  if (entry.save === "saved")
    return (
      <div className={scroll}>
        <PhotoSavedNotice entry={entry} />
        {about}
      </div>
    );
  return (
    <PhotoDocumentForm
      screen={screen}
      entry={entry}
      photo={<PaperStrip src={photoDataUrl(entry)} onOpen={onOpenPhoto} />}
      // Not read yet: reading it comes before the fields.
      before={
        <>
          {note}
          {unread ? (
            <div className="border-b border-border">{about}</div>
          ) : null}
        </>
      }
      after={unread ? null : about}
    />
  );
}

/**
 * The paper above the fields of an item, a few lines high. Where a line is on it is not known, so it
 * is scrolled by hand and stays where it was for the next item.
 */
function PaperStrip({ src, onOpen }: { src: string; onOpen: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className="h-30 overflow-y-auto overscroll-contain border border-border bg-muted"
    >
      <button
        type="button"
        aria-label="전표 사진 크게 보기"
        className="block w-full focus-visible:-outline-offset-2"
        onClick={onOpen}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
        <img
          src={src}
          alt=""
          className="w-full"
          onLoad={({ currentTarget }) => {
            // Past the head of the slip, where its items begin.
            if (ref.current)
              ref.current.scrollTop = currentTarget.height * 0.22;
          }}
        />
      </button>
    </div>
  );
}
