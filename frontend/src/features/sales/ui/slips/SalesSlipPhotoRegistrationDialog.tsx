import { useRef, useState } from "react";
import { Camera, ImagePlus, LoaderCircle, X } from "lucide-react";
import type { SalesSlip } from "@/entities/farm/types";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { Button } from "@/shared/ui/primitives/button";
import { SalesSlipFloatingPhoto } from "./SalesSlipFloatingPhoto";
import {
  PhotoDocumentForm,
  PhotoEntryNotes,
  PhotoFigureImage,
  PhotoFileInputs,
  PhotoRegionEditorHost,
  PhotoRegistrationProgress,
  PhotoStatusBadge,
  photoDataUrl,
} from "./PhotoRegistrationParts";
import {
  usePhotoRegistrationScreen,
  type PhotoRegistrationScreen,
} from "./usePhotoRegistrationScreen";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { MobilePhotoRegistration } from "../mobile/MobilePhotoRegistration";

export function SalesSlipPhotoRegistrationDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (slip: SalesSlip) => Promise<void>;
}) {
  // The state lives here so photos survive a tablet rotating across the phone breakpoint.
  const screen = usePhotoRegistrationScreen({ onSaved, onClose });
  const mobile = useMobileLayout();
  if (mobile === null) return null;
  return mobile ? (
    <MobilePhotoRegistration screen={screen} />
  ) : (
    <DesktopPhotoRegistration screen={screen} />
  );
}

function DesktopPhotoRegistration({
  screen,
}: {
  screen: PhotoRegistrationScreen;
}) {
  const {
    photos,
    selected,
    originals,
    documents,
    remaining,
    children,
    parent,
    cannotRemove,
    blocking,
    regionEditor,
    processingPhotoIds,
    rotations,
    requestClose,
    openRegionEditor,
  } = screen;
  // Kept here so the chosen size survives scrolling and switching documents.
  const [previewWidth, setPreviewWidth] = useState<number>();
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const photoAreaRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const buttonBaseClass =
    "inline-flex h-8 items-center justify-center gap-2 rounded-md border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60";
  const buttonClass = `${buttonBaseClass} border-input bg-white text-[#29422e] hover:bg-muted`;
  const primaryButtonClass = `${buttonBaseClass} border-primary bg-primary text-white hover:bg-[#10783a]`;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] max-w-6xl flex-col overflow-hidden rounded-md bg-[#f5fbf5]"
        style={{
          top: "1rem",
          bottom: "1rem",
          left: "1rem",
          right: "1rem",
          margin: "auto",
          transform: "none",
          translate: "none",
        }}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          requestClose();
        }}
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#dbe8dc] bg-white px-5 py-3">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <DialogTitle className="text-xl font-semibold text-foreground">
              사진으로 등록
            </DialogTitle>
            <p className="text-sm text-[#5c6a60]">
              자동 입력을 누르면 전표 찾기부터 내용 입력까지 진행합니다. 입력
              내용을 확인하고 저장해주세요.
            </p>
          </div>
          <Button
            type="button"
            aria-label="닫기"
            disabled={blocking}
            onClick={requestClose}
            variant="outline"
            size="icon-sm"
            className="shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </header>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#dbe8dc] px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass}
              disabled={!screen.canAddPhotos}
              onClick={() => cameraRef.current?.click()}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              사진 촬영
            </button>
            <button
              type="button"
              className={originals.length ? buttonClass : primaryButtonClass}
              disabled={!screen.canAddPhotos}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              사진 추가
            </button>
            <button
              type="button"
              className={primaryButtonClass}
              disabled={!screen.canAutomaticInput}
              onClick={screen.automaticInput}
            >
              {photos.busy === "prepare" || photos.busy === "read" ? (
                <LoaderCircle
                  className="h-4 w-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              자동 입력
            </button>
          </div>
          <p className="text-xs text-[#5c6a60]" role="status">
            원본 사진 {originals.length}/10장 · 전표 {documents.length}개 · 저장
            완료 {documents.length - remaining}건
          </p>
          <PhotoFileInputs
            screen={screen}
            fileRef={fileRef}
            cameraRef={cameraRef}
          />
          {photos.uploadError ? (
            <p
              role="alert"
              className="basis-full text-sm whitespace-pre-line text-[#9b341e]"
            >
              {photos.uploadError}
            </p>
          ) : null}
        </div>
        <PhotoRegistrationProgress screen={screen} />
        {photos.busy === "read" ? (
          <p
            role="note"
            className="shrink-0 border-b border-[#dbe8dc] bg-white px-4 py-2 text-xs text-[#526158]"
          >
            입력을 마친 전표는 목록에서 먼저 확인할 수 있습니다. 편집과 저장은
            자동 입력이 끝나면 가능합니다.
          </p>
        ) : null}
        {selected ? (
          <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)] lg:grid-rows-1">
            <nav
              aria-label="등록할 전표 사진"
              className="flex gap-2 overflow-x-auto border-b border-[#dbe8dc] p-3 lg:block lg:space-y-2 lg:overflow-y-auto lg:border-r lg:border-b-0"
            >
              {photos.entries.map((entry) => {
                return (
                  <button
                    key={entry.id}
                    type="button"
                    aria-current={entry.id === selected.id ? "true" : undefined}
                    disabled={blocking}
                    className={`w-48 min-w-40 shrink-0 rounded-md border p-3 text-left ${entry.parentId ? "ml-4 lg:w-[calc(100%-1rem)]" : "lg:w-full"} ${entry.id === selected.id ? "border-primary bg-[#e8f6eb]" : "border-border bg-white"} disabled:opacity-60`}
                    onClick={() => photos.setSelectedId(entry.id)}
                  >
                    <span
                      title={entry.photo.fileName}
                      className="block truncate text-sm font-semibold text-foreground"
                    >
                      {entry.parentId
                        ? "└ "
                        : `${originals.findIndex((original) => original.id === entry.id) + 1}. `}
                      {entry.photo.fileName}
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                      {!entry.parentId ? (
                        <span className="text-xs text-[#526158]">원본</span>
                      ) : null}
                      <PhotoStatusBadge screen={screen} entry={entry} />
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="relative min-h-0 min-w-0">
              <div ref={detailScrollRef} className="h-full overflow-y-auto">
                <section
                  aria-label="선택한 전표 사진"
                  className="mx-5 mt-5 rounded-md border border-[#cfe0d2] bg-white p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="min-w-0 text-sm font-bold break-all text-[#26352b]">
                      {selected.photo.fileName}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {!selected.parentId ? (
                        <label className="flex items-center gap-2 text-xs text-[#526158]">
                          회전
                          <select
                            aria-label="전표 자동 찾기 시 사진 회전"
                            value={rotations[selected.id] ?? -1}
                            disabled={photos.busy !== null}
                            onChange={(event) =>
                              screen.setRotation(
                                selected.id,
                                Number(event.target.value),
                              )
                            }
                            className="h-8 rounded-md border border-input bg-white px-2"
                          >
                            <option value={-1}>자동</option>
                            {[0, 90, 180, 270].map((degrees) => (
                              <option key={degrees} value={degrees}>
                                {degrees}° 시계 방향
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      {!selected.parentId ? (
                        <>
                          <button
                            type="button"
                            className={
                              children.length ? buttonClass : primaryButtonClass
                            }
                            disabled={photos.busy !== null || cannotRemove}
                            onClick={() => void screen.detectSelectedRegions()}
                          >
                            {processingPhotoIds.includes(selected.id) &&
                            !regionEditor
                              ? "전표 찾는 중…"
                              : "전표 자동 찾기"}
                          </button>
                          <button
                            type="button"
                            className={buttonClass}
                            disabled={photos.busy !== null}
                            onClick={() => openRegionEditor()}
                          >
                            {children.length
                              ? "전표 영역 수정"
                              : "직접 영역 선택"}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={buttonClass}
                          disabled={screen.isLocked(selected)}
                          onClick={() => openRegionEditor(selected.id)}
                        >
                          전표 영역 수정
                        </button>
                      )}
                      {selected.parentId ? (
                        <button
                          type="button"
                          className={
                            selected.read === "ready"
                              ? buttonClass
                              : primaryButtonClass
                          }
                          disabled={
                            photos.busy !== null ||
                            photos.reading !== null ||
                            cannotRemove
                          }
                          onClick={() => void screen.extractSelectedDocument()}
                        >
                          {selected.read === "reading" ? (
                            <LoaderCircle
                              className="h-4 w-4 animate-spin motion-reduce:animate-none"
                              aria-hidden="true"
                            />
                          ) : null}
                          {selected.read === "reading"
                            ? "전표 읽어 입력 중…"
                            : selected.read === "ready"
                              ? "다시 읽어 입력"
                              : "사진 읽어 입력"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className={buttonClass}
                        disabled={photos.busy !== null || cannotRemove}
                        onClick={photos.removeSelected}
                      >
                        사진 제거
                      </button>
                    </div>
                  </div>
                  {!selected.parentId ? (
                    <p className="mb-3 text-sm text-[#526158]">
                      {children.length
                        ? "전표 영역을 선택했습니다. 자동 입력을 누르면 내용을 읽어 입력합니다. 영역이 맞지 않으면 전표 영역 수정으로 조정하세요."
                        : "자동 입력을 누르면 전표를 찾아 내용을 입력합니다. 직접 영역 선택으로 전표 영역을 먼저 지정할 수도 있습니다."}
                    </p>
                  ) : null}
                  <div
                    ref={photoAreaRef}
                    className={`grid gap-4 ${selected.parentId ? "grid-cols-2" : "sm:grid-cols-2"}`}
                  >
                    {(selected.parentId
                      ? [parent, selected]
                      : [selected, ...children]
                    )
                      .filter((entry) => entry != null)
                      .map((entry) => (
                        <figure key={entry.id} className="min-w-0">
                          <figcaption className="mb-2 text-xs font-semibold break-all text-[#526158]">
                            {entry.parentId ? "잘라낸 전표" : "원본"} ·{" "}
                            {entry.photo.fileName}
                          </figcaption>
                          <PhotoFigureImage screen={screen} entry={entry} />
                        </figure>
                      ))}
                  </div>

                  <PhotoEntryNotes entry={selected} />
                </section>
                <PhotoDocumentForm screen={screen} entry={selected} />
              </div>
              {selected.parentId ? (
                <SalesSlipFloatingPhoto
                  key={selected.id}
                  src={photoDataUrl(selected)}
                  scrollRoot={detailScrollRef}
                  photoArea={photoAreaRef}
                  width={previewWidth}
                  onWidthChange={setPreviewWidth}
                />
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-5 text-center text-[#5c6a60]">
            <Camera className="h-10 w-10 text-primary" aria-hidden="true" />
            <p className="text-base font-semibold">전표 사진을 추가하세요.</p>
            <p className="text-sm">
              촬영하거나 여러 사진을 선택할 수 있습니다. JPEG·PNG, 사진당 최대
              8MB.
            </p>
          </div>
        )}
        <PhotoRegionEditorHost screen={screen} />
      </DialogContent>
    </Dialog>
  );
}
