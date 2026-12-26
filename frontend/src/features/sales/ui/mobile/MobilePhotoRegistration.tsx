import { useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  ImagePlus,
  LoaderCircle,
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
import { PhotoZoomDialog } from "../slips/SalesSlipPhotoViewer";
import {
  PhotoDocumentForm,
  PhotoEntryNotes,
  PhotoFigureImage,
  PhotoFileInputs,
  PhotoRegionEditorHost,
  PhotoRegistrationProgress,
  PhotoStatusBadge,
  photoDataUrl,
} from "../slips/PhotoRegistrationParts";
import type {
  PhotoEntry,
  PhotoRegistrationScreen,
} from "../slips/usePhotoRegistrationScreen";

const actionButton =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-input bg-white px-3 text-sm font-semibold text-foreground disabled:opacity-60";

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

  function entryTitle(entry: PhotoEntry) {
    const originalIndex = screen.originals.findIndex(
      (original) => original.id === (entry.parentId ?? entry.id),
    );
    if (!entry.parentId) return `원본 ${originalIndex + 1}`;
    const siblings = photos.entries.filter(
      (sibling) => sibling.parentId === entry.parentId,
    );
    return `전표 ${originalIndex + 1}-${siblings.indexOf(entry) + 1}`;
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) void screen.requestClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-transparent"
        className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col bg-background text-foreground shadow-none"
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          if (detail) setView("list");
          else void screen.requestClose();
        }}
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <header className="flex h-14 shrink-0 items-center gap-1 border-b border-border bg-white px-1.5">
          {detail ? (
            <button
              type="button"
              className="flex h-11 shrink-0 items-center gap-0.5 rounded-md pr-2 pl-1 text-sm"
              onClick={() => setView("list")}
            >
              <ChevronLeft size={22} aria-hidden="true" />
              사진 목록
            </button>
          ) : null}
          <DialogTitle
            className={cn(
              "min-w-0 flex-1 truncate text-base font-bold",
              detail ? "text-center" : "pl-2.5",
            )}
          >
            {detail ? entryTitle(detail) : "사진으로 등록"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            전표 사진을 추가하고 자동 입력한 뒤 확인해 저장합니다.
          </DialogDescription>
          {detail ? (
            // The photo scrolls away while the fields below it are filled in.
            <button
              ref={photoButtonRef}
              type="button"
              className="flex h-11 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-semibold text-primary-strong"
              onClick={() => setPhotoOpen(true)}
            >
              <ImageIcon size={18} aria-hidden="true" />
              사진 보기
            </button>
          ) : (
            <button
              type="button"
              className="h-11 shrink-0 rounded-md border border-input bg-white px-3.5 text-sm disabled:opacity-50"
              disabled={screen.blocking}
              onClick={() => void screen.requestClose()}
            >
              닫기
            </button>
          )}
        </header>
        <PhotoRegistrationProgress screen={screen} />
        {detail ? (
          <PhotoDetail
            screen={screen}
            entry={detail}
            onRemoved={() => setView("list")}
          />
        ) : (
          <>
            <div className="shrink-0 border-b border-border bg-white p-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={cn(
                    actionButton,
                    "h-13 border-primary text-base text-primary-strong",
                  )}
                  disabled={!screen.canAddPhotos}
                  onClick={() => cameraRef.current?.click()}
                >
                  <Camera size={20} aria-hidden="true" />
                  사진 촬영
                </button>
                <button
                  type="button"
                  className={cn(actionButton, "h-13 text-base")}
                  disabled={!screen.canAddPhotos}
                  onClick={() => fileRef.current?.click()}
                >
                  <ImagePlus size={20} aria-hidden="true" />
                  앨범에서 추가
                </button>
              </div>
              <p
                role="status"
                className="mt-2.5 text-sm text-foreground-subtle"
              >
                원본 사진 {screen.originals.length}/10장 · 전표{" "}
                {screen.documents.length}개 · 저장 완료{" "}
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
                className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-3"
              >
                {photos.entries.map((entry) => (
                  <li key={entry.id} className={entry.parentId ? "ml-5" : ""}>
                    <button
                      type="button"
                      disabled={screen.blocking}
                      className="flex w-full items-center gap-3 rounded-md border border-border bg-white px-3 py-2.5 text-left shadow-xs disabled:opacity-60"
                      onClick={() => {
                        photos.setSelectedId(entry.id);
                        setView("detail");
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL thumbnail */}
                      <img
                        src={photoDataUrl(entry)}
                        alt=""
                        className="h-16 w-13 shrink-0 rounded-md border border-border bg-muted object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">
                          {entryTitle(entry)}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {entry.photo.fileName}
                        </span>
                        <PhotoStatusBadge
                          screen={screen}
                          entry={entry}
                          className="mt-1.5"
                        />
                      </span>
                      <ChevronRight
                        size={20}
                        aria-hidden="true"
                        className="shrink-0 text-muted-foreground"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-5 text-center text-foreground-subtle">
                <Camera className="h-10 w-10 text-primary" aria-hidden="true" />
                <p className="text-base font-semibold">
                  전표 사진을 추가하세요.
                </p>
                <p className="text-sm">
                  촬영하거나 여러 사진을 선택할 수 있습니다. JPEG·PNG, 사진당
                  최대 8MB.
                </p>
              </div>
            )}
            <footer className="flex shrink-0 gap-2 border-t border-border bg-white px-3.5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(31,42,36,0.06)]">
              {photos.busy === "read" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="h-13 flex-1 text-base"
                  disabled={photos.cancelling}
                  onClick={() => void photos.cancelReading()}
                >
                  {photos.cancelling ? "중지 중…" : "자동 입력 중지"}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="lg"
                  className="h-13 flex-1 text-base"
                  disabled={!screen.canAutomaticInput}
                  onClick={() => void screen.automaticInput()}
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
            title={entryTitle(detail)}
            onClose={() => setPhotoOpen(false)}
            onReturnFocus={() => photoButtonRef.current?.focus()}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PhotoDetail({
  screen,
  entry,
  onRemoved,
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
  onRemoved: () => void;
}) {
  const { photos } = screen;
  const busy = photos.busy !== null;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {photos.busy === "read" ? (
        <p
          role="note"
          className="border-b border-border bg-white px-4 py-2 text-xs text-foreground-subtle"
        >
          입력값 편집은 자동 입력이 끝나면 가능합니다.
        </p>
      ) : null}
      <section
        aria-label="선택한 전표 사진"
        className="border-b border-border bg-white p-3"
      >
        <PhotoFigureImage
          screen={screen}
          entry={entry}
          className="max-h-56 w-full rounded-md bg-muted object-contain"
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          {entry.parentId ? (
            <>
              <button
                type="button"
                className={actionButton}
                disabled={busy}
                onClick={() => screen.openRegionEditor(entry.id)}
              >
                영역 수정
              </button>
              <button
                type="button"
                className={cn(
                  actionButton,
                  entry.read !== "ready" &&
                    "border-primary bg-primary text-primary-foreground",
                )}
                disabled={busy || screen.cannotRemove}
                onClick={() => void screen.extractSelectedDocument()}
              >
                {entry.read === "reading"
                  ? "읽어 입력 중…"
                  : entry.read === "ready"
                    ? "다시 읽어 입력"
                    : "사진 읽어 입력"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={cn(
                  actionButton,
                  !screen.children.length &&
                    "border-primary bg-primary text-primary-foreground",
                )}
                disabled={busy || screen.cannotRemove}
                onClick={() => void screen.detectSelectedRegions()}
              >
                {screen.processingPhotoIds.includes(entry.id) &&
                !screen.regionEditor
                  ? "전표 찾는 중…"
                  : "전표 자동 찾기"}
              </button>
              <button
                type="button"
                className={actionButton}
                disabled={busy}
                onClick={() => screen.openRegionEditor()}
              >
                {screen.children.length ? "영역 수정" : "직접 영역 선택"}
              </button>
              <label className="flex h-11 items-center gap-2 text-sm text-foreground-subtle">
                회전
                <select
                  aria-label="전표 자동 찾기 시 사진 회전"
                  value={screen.rotations[entry.id] ?? -1}
                  disabled={busy}
                  onChange={(event) =>
                    screen.setRotation(entry.id, Number(event.target.value))
                  }
                  className="h-11 min-w-0 flex-1 rounded-md border border-input bg-white px-2"
                >
                  <option value={-1}>자동</option>
                  {[0, 90, 180, 270].map((degrees) => (
                    <option key={degrees} value={degrees}>
                      {degrees}°
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <button
            type="button"
            className={cn(actionButton, "text-destructive")}
            disabled={busy || screen.cannotRemove}
            onClick={async () => {
              await photos.removeSelected();
              onRemoved();
            }}
          >
            사진 제거
          </button>
        </div>
        {!entry.parentId ? (
          <p className="mt-3 text-sm text-foreground-subtle">
            {screen.children.length
              ? "전표 영역을 선택했습니다. 사진 목록의 자동 입력을 누르면 내용을 읽어 입력합니다."
              : "자동 입력을 누르면 전표를 찾아 내용을 입력합니다. 직접 영역 선택으로 전표 영역을 먼저 지정할 수도 있습니다."}
          </p>
        ) : null}
        <PhotoEntryNotes entry={entry} />
      </section>
      <PhotoDocumentForm screen={screen} entry={entry} />
    </div>
  );
}
