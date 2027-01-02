"use client";

import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Camera, ImagePlus } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { useListShare } from "@/shared/lib/useListShare";
import { DialogFrameLayout, DialogWindow } from "@/shared/ui/DialogFrame";
import { InlineError } from "@/shared/ui/InlineError";
import { SplitHandle } from "@/shared/ui/SplitHandle";
import { Button } from "@/shared/ui/primitives/button";
import { clampPhotoShare } from "../../lib/photoShare";
import { salesSlipMissing } from "../../lib/salesForm";
import { ActiveReviewContext } from "../common/InputReview";
import { PhotoOriginalPane } from "./PhotoOriginalPane";
import { PhotoDocumentPane } from "./PhotoDocumentPane";
import { PhotoRegistrationList } from "./PhotoRegistrationList";
import {
  PhotoFileInputs,
  PhotoRegionEditorHost,
  PhotoRegistrationProgress,
  PhotoSavedNotice,
  photoOperation,
  photoSlipForm,
} from "./PhotoRegistrationParts";
import { SalesSlipFields } from "./SalesSlipFields";
import { SalesSlipTotals } from "./SalesSlipTotals";
import { usePhotoDocumentNames } from "./usePhotoDocumentNames";
import type {
  PhotoEntry,
  PhotoRegistrationScreen,
} from "./usePhotoRegistrationScreen";

const TITLE = "사진으로 등록";

/**
 * "사진으로 등록" on wide screens: the photos, the photo of one slip and what was read from it side by
 * side, so that the two can be compared without scrolling. Phones have `MobilePhotoRegistration`.
 */
export function PhotoRegistrationWindow({
  screen,
}: {
  screen: PhotoRegistrationScreen;
}) {
  const { photos, selected, originals, documents, remaining } = screen;
  const formId = useId();
  const nameOf = usePhotoDocumentNames(documents);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  // The line of the list being looked at, on the document it belongs to.
  const [reviewed, setReviewed] = useState<{ id: string; target: string }>();
  const activeReview =
    reviewed && reviewed.id === selected?.id ? reviewed.target : null;
  function activateReview(target: string | null) {
    setReviewed(target && selected ? { id: selected.id, target } : undefined);
  }

  const editing =
    selected?.parentId && selected.save !== "saved" ? selected : null;
  const form = editing && photoSlipForm(screen, editing);
  const missing = form && salesSlipMissing(form.form);
  // While something is still to be chosen, the line beside the buttons says so.
  const issue = missing ? null : form?.allocationIssue;
  const locked = editing != null && screen.isLocked(editing);

  const addButtons = (main: boolean) => (
    <>
      <Button
        variant="outline"
        disabled={!screen.canAddPhotos}
        onClick={() => cameraRef.current?.click()}
      >
        <Camera className="size-4" aria-hidden="true" />
        사진 촬영
      </Button>
      <Button
        variant={main ? "default" : "outline"}
        disabled={!screen.canAddPhotos}
        onClick={() => fileRef.current?.click()}
      >
        <ImagePlus className="size-4" aria-hidden="true" />
        사진 추가
      </Button>
    </>
  );
  const uploadError = photos.uploadError ? (
    <InlineError className="whitespace-pre-line">
      {photos.uploadError}
    </InlineError>
  ) : null;

  return (
    <DialogWindow
      title={TITLE}
      phoneBack="전표 목록"
      width="h-[calc(100dvh-2rem)] max-w-[90rem]"
      saving={screen.blocking}
      holdOpen
      onClose={() => void screen.requestClose()}
    >
      <DialogFrameLayout
        title={TITLE}
        fill
        saving={screen.blocking}
        savingNote={
          photos.busy === "upload"
            ? "사진을 불러오는 동안은 닫을 수 없습니다."
            : photos.busy === "prepare"
              ? "전표 사진을 만드는 동안은 닫을 수 없습니다."
              : undefined
        }
        closeLabel={documents.length && !remaining ? "닫기" : "취소"}
        error={
          issue || form?.errorMessage ? (
            <>
              {issue ? <span className="block">{issue}</span> : null}
              {form?.errorMessage ? (
                <span className="block">{form.errorMessage}</span>
              ) : null}
            </>
          ) : null
        }
        note={
          form && editing ? (
            <SalesSlipTotals
              form={form.form}
              partner={nameOf(editing)}
              totalAmount={form.totalAmount}
              missing={locked ? null : missing}
            />
          ) : null
        }
        actions={
          editing ? (
            <Button
              type="submit"
              form={formId}
              disabled={locked || missing != null || issue != null}
            >
              {editing.save === "saving"
                ? "저장 중"
                : editing.pendingPayload
                  ? "저장 결과 다시 확인"
                  : "전표 저장"}
            </Button>
          ) : null
        }
      >
        <PhotoFileInputs
          screen={screen}
          fileRef={fileRef}
          cameraRef={cameraRef}
        />
        {selected ? (
          <>
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
              {addButtons(false)}
              {photoOperation(screen) ? (
                <PhotoRegistrationProgress screen={screen} />
              ) : (
                <Button
                  disabled={!screen.canAutomaticInput}
                  onClick={screen.automaticInput}
                >
                  자동 입력
                </Button>
              )}
              <p
                role="status"
                className="ml-auto truncate text-meta text-label tabular-nums"
              >
                원본 사진 {originals.length}/10장 · 전표 {documents.length}개 ·
                저장 완료 {documents.length - remaining}건
              </p>
            </div>
            {uploadError ? (
              <div className="shrink-0 border-b border-border px-4 py-2">
                {uploadError}
              </div>
            ) : null}
            <PhotoColumns>
              {(handle) => (
                <>
                  <PhotoRegistrationList
                    screen={screen}
                    nameOf={nameOf}
                    activeReview={activeReview}
                    onActivateReview={activateReview}
                  />
                  {selected.parentId ? (
                    <>
                      <PhotoDocumentPane
                        key={selected.id}
                        screen={screen}
                        entry={selected}
                      />
                      {/* relative: text for screen readers only stays inside this column. */}
                      <div
                        className="table-scroll relative col-start-3 row-start-1 flex min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain px-3 py-3 xl:px-4"
                        onFocusCapture={(event) =>
                          activateReview(
                            event.target
                              .closest("[data-review-target]")
                              ?.getAttribute("data-review-target") ?? null,
                          )
                        }
                      >
                        {editing && form ? (
                          <ActiveReviewContext value={activeReview}>
                            <form
                              key={editing.id}
                              id={formId}
                              aria-busy={locked}
                              className="flex min-h-88 flex-1 flex-col space-y-2 [&_fieldset]:space-y-2"
                              onSubmit={(event) => {
                                if (locked) event.preventDefault();
                                else form.onSubmit(event);
                              }}
                            >
                              <ReadingNote screen={screen} entry={editing} />
                              <SalesSlipFields
                                {...form}
                                disabled={form.readOnly}
                                narrow
                              />
                            </form>
                          </ActiveReviewContext>
                        ) : (
                          <PhotoSavedNotice
                            entry={selected}
                            className="rounded-sm border-[#a9cfb4] bg-success-soft px-3 py-2 text-primary-strong"
                          />
                        )}
                      </div>
                      {handle}
                    </>
                  ) : (
                    <PhotoOriginalPane
                      key={selected.id}
                      screen={screen}
                      entry={selected}
                      nameOf={nameOf}
                    />
                  )}
                </>
              )}
            </PhotoColumns>
          </>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-5 text-center">
            <div>
              <p className="text-base font-semibold text-foreground">
                전표 사진을 추가하세요.
              </p>
              <p className="mt-1 text-sm text-label">
                한 장에 전표가 여러 개 있어도 됩니다. JPEG·PNG, 사진당 최대 8MB,
                10장까지.
              </p>
            </div>
            <div className="flex gap-2">{addButtons(true)}</div>
            <PhotoRegistrationProgress screen={screen} />
            {uploadError}
          </div>
        )}
        <PhotoRegionEditorHost screen={screen} />
      </DialogFrameLayout>
    </DialogWindow>
  );
}

/** Why the values cannot be changed yet. */
function ReadingNote({
  screen,
  entry,
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
}) {
  const { photos } = screen;
  const text = photos.isRereading(entry)
    ? "이 전표를 다시 읽고 있습니다. 끝나면 편집하고 저장할 수 있습니다."
    : photos.busy === "read"
      ? "입력을 마친 전표는 먼저 볼 수 있습니다. 편집과 저장은 자동 입력이 끝나면 할 수 있습니다."
      : null;
  return text ? (
    <p className="shrink-0 text-meta break-keep text-label">{text}</p>
  ) : null;
}

/** The list, the photo and the slip side by side, with a handle between the last two. */
function PhotoColumns({
  children,
}: {
  children: (handle: ReactNode) => ReactNode;
}) {
  const [savedShare, saveShare] = useListShare("sales-slip-photo");
  const [dragShare, setDragShare] = useState<number | null>(null);
  const share = dragShare ?? savedShare;
  return (
    <div
      className={cn(
        "relative grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] [--photo-list:12.25rem] xl:[--photo-list:15.25rem]",
        // The same least widths as `clampPhotoShare`, for a window narrower than it was dragged in.
        share == null
          ? "grid-cols-[var(--photo-list)_clamp(14rem,55vw_-_22.5rem,28.25rem)_minmax(0,1fr)]"
          : "grid-cols-[var(--photo-list)_minmax(14rem,var(--photo-share))_minmax(24rem,1fr)]",
      )}
      style={
        {
          "--photo-share": share == null ? undefined : `${share}%`,
        } as CSSProperties
      }
    >
      {children(
        <SplitHandle
          flush
          label="사진과 입력 너비 조절"
          className="col-start-3"
          track={1}
          clamp={clampPhotoShare}
          share={share}
          onResize={setDragShare}
          onCommit={(next) => {
            saveShare(next);
            setDragShare(null);
          }}
        />,
      )}
    </div>
  );
}
