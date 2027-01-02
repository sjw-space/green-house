import type { ComponentProps, RefObject, SubmitEvent } from "react";
import dynamic from "next/dynamic";
import {
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  LoaderCircle,
  ScanLine,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { StatusBadge, type StatusBadgeTone } from "@/shared/ui/StatusBadge";
import {
  calculateSalesTotal,
  salesAllocationIssue,
  selectedSalesGroups,
} from "../../lib/salesForm";
import { SalesSlipCreateForm } from "./SalesSlipCreateForm";
import { SalesSlipPhotoProgress } from "./SalesSlipPhotoProgress";
import { SalesSlipPhotoViewer } from "./SalesSlipPhotoViewer";
import { SalesSlipReviewList } from "./SalesSlipReviewList";
import { SalesSlipSourceRegions } from "./SalesSlipSourceRegions";
import type {
  PhotoEntry,
  PhotoRegistrationScreen,
  PhotoStatus,
} from "./usePhotoRegistrationScreen";

export const photoStatuses = {
  regionsNeeded: { label: "영역 선택 필요", tone: "waiting", icon: ScanLine },
  regionsReady: { label: "영역 선택 완료", tone: "complete", icon: Check },
  regionProcessing: {
    label: "전표 찾는 중",
    tone: "processing",
    icon: LoaderCircle,
  },
  regionFailed: { label: "영역 처리 실패", tone: "error", icon: CircleAlert },
  waiting: { label: "사진 읽기 대기", tone: "waiting", icon: Clock3 },
  reading: { label: "읽어 입력 중", tone: "processing", icon: LoaderCircle },
  readFailed: { label: "사진 읽기 실패", tone: "error", icon: CircleAlert },
  review: { label: "확인 필요", tone: "review", icon: CircleAlert },
  needsAttention: { label: "확인 필요", tone: "error", icon: CircleAlert },
  saving: { label: "저장 중", tone: "processing", icon: LoaderCircle },
  saved: { label: "저장 완료", tone: "complete", icon: CheckCircle2 },
  saveUncertain: {
    label: "저장 결과 확인 필요",
    tone: "review",
    icon: CircleAlert,
  },
} as const satisfies Record<PhotoStatus, unknown>;

const photoStatusTones: Record<
  (typeof photoStatuses)[PhotoStatus]["tone"],
  StatusBadgeTone
> = {
  waiting: "gray",
  processing: "blue",
  review: "orange",
  complete: "green",
  error: "red",
};

const SalesSlipRegionEditor = dynamic(
  () =>
    import("./SalesSlipRegionEditor").then(
      (module) => module.SalesSlipRegionEditor,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="fixed inset-0 z-[1051] flex items-center justify-center bg-black/30 text-white"
      >
        전표 영역 편집기 여는 중…
      </div>
    ),
  },
);

export function photoDataUrl(entry: PhotoEntry) {
  return `data:${entry.photo.contentType};base64,${entry.photo.contentBase64}`;
}

/** Phones. Wide screens have `PhotoStatusText`. */
export function PhotoStatusBadge({
  screen,
  entry,
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
}) {
  const status = screen.statusOf(entry);
  const badge = photoStatuses[status];
  const reviewCount = status === "review" ? screen.reviewCountOf(entry) : 0;
  const ready = status === "review" && reviewCount === 0;
  return (
    <StatusBadge tone={ready ? "blue" : photoStatusTones[badge.tone]}>
      {badge.tone === "processing" ? (
        <LoaderCircle
          className="mr-1 size-3.5 shrink-0 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : null}
      {status === "regionProcessing" ? (
        screen.regionProcessingLabel
      ) : ready ? (
        "저장 대기"
      ) : status === "review" ? (
        <>
          확인<span className="sr-only"> 필요</span>
          <span className="ml-1 tabular-nums">{reviewCount}</span>
          <span className="sr-only">건</span>
        </>
      ) : (
        badge.label
      )}
    </StatusBadge>
  );
}

export function PhotoFileInputs({
  screen,
  fileRef,
  cameraRef,
}: {
  screen: PhotoRegistrationScreen;
  fileRef: RefObject<HTMLInputElement | null>;
  cameraRef: RefObject<HTMLInputElement | null>;
}) {
  const { photos } = screen;
  return (
    <>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/jpeg,image/png"
        className="sr-only"
        tabIndex={-1}
        aria-label="전표 사진 추가"
        disabled={photos.busy !== null}
        onChange={(event) => {
          void photos.addFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-label="전표 사진 촬영"
        disabled={photos.busy !== null}
        onChange={(event) => {
          void photos.addFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
    </>
  );
}

/** What the registration is doing now; shown in place of the 자동 입력 button. */
export function photoOperation({ photos }: PhotoRegistrationScreen) {
  if (photos.cancelling) return "cancel";
  // A document being read again stays visible here while others are edited or saved.
  return photos.reading ? "read" : photos.busy;
}

export function PhotoRegistrationProgress({
  screen,
  stoppable = true,
}: {
  screen: PhotoRegistrationScreen;
  /** False where the screen has its own stop button. */
  stoppable?: boolean;
}) {
  const { photos } = screen;
  const operation = photoOperation(screen);
  if (!operation) return null;
  return (
    <SalesSlipPhotoProgress
      // Stopping is part of the same reading, so the elapsed time goes on.
      key={operation === "cancel" ? "read" : operation}
      operation={operation}
      onCancel={
        operation === "read" && stoppable
          ? () => void photos.cancelReading()
          : undefined
      }
      regionProcessingMode={screen.regionProcessingMode}
      regionProcessingProgress={photos.regionProcessingProgress ?? undefined}
      extractionProgress={photos.extractionProgress ?? undefined}
      readingProgress={photos.readingProgress}
      readingProgressUnavailable={photos.readingProgressUnavailable}
      preparingReadingSession={photos.preparingReadingSession}
      activePhotos={photos.entries
        .filter((entry) =>
          (operation === "prepare"
            ? screen.processingPhotoIds
            : operation === "read"
              ? (photos.extractionProgress?.photoIds ?? [])
              : []
          ).includes(entry.id),
        )
        .map((entry) => ({
          id: entry.id,
          fileName: entry.photo.fileName,
        }))}
      onSelectPhoto={operation === "read" ? photos.setSelectedId : undefined}
    />
  );
}

/** The original with its document regions, or a cropped document photo. */
export function PhotoFigureImage({
  screen,
  entry,
  className,
  onOpen,
  ...regions
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
  className?: string;
} & Pick<
  ComponentProps<typeof SalesSlipSourceRegions>,
  "current" | "tags" | "maxHeight" | "onOpen"
>) {
  const { photos } = screen;
  if (!entry.parentId)
    return (
      <SalesSlipSourceRegions
        photo={entry.photo}
        regions={photos.entries
          .filter((child) => child.parentId === entry.id && child.region)
          .map((child) => ({
            id: child.id,
            region: child.region!,
            locked:
              child.save !== "draft" ||
              Boolean(child.pendingPayload) ||
              photos.isRereading(child),
          }))}
        disabled={photos.busy !== null}
        onSelect={(id) => screen.openRegionEditor(id)}
        onOpen={onOpen}
        {...regions}
      />
    );
  return (
    <SalesSlipPhotoViewer
      src={photoDataUrl(entry)}
      alt="잘라낸 전표 사진"
      width={900}
      height={600}
      className={className}
      onOpen={onOpen}
    />
  );
}

/** Error, recognition and save notes of the selected photo. */
export function PhotoEntryNotes({
  entry,
  fileName = false,
}: {
  entry: PhotoEntry;
  /** Where the name of the file is nowhere else on the screen. */
  fileName?: boolean;
}) {
  return (
    <>
      {!entry.parentId && entry.error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {entry.error}
        </p>
      ) : null}
      <p className="mt-2 text-sm text-muted-foreground lg:text-meta">
        사진 ID: {entry.id.slice(0, 12)}
        {fileName ? ` · ${entry.photo.fileName}` : ""}
      </p>
      {entry.recognition ? (
        <p
          className="mt-0.5 text-sm text-muted-foreground lg:text-meta"
          role="status"
        >
          인식 신뢰도 {entry.recognition.confidence}/100 · AI 자체 평가
          {entry.recognition.imageLongEdge
            ? ` · 긴 변 ${entry.recognition.imageLongEdge}px`
            : ""}
          {entry.recognition.attempts === 2 ? " · 고해상도 재인식 시도" : ""}
        </p>
      ) : null}
      {entry.parentId && entry.notes.length ? (
        <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-foreground-subtle">
          {entry.notes.map((note, index) => (
            <li key={index}>{note}</li>
          ))}
        </ul>
      ) : null}
      {entry.corrections.length ? (
        <details className="mt-3 text-sm text-foreground-subtle">
          <summary className="w-fit cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-lg:py-2">
            서버가 채우거나 바꾼 값 {entry.corrections.length}건
          </summary>
          <ul className="mt-1.5 space-y-1">
            {entry.corrections.map((line, index) => (
              <li key={index} className="break-words">
                <span className="font-semibold">{line.title}</span> 사진{" "}
                {line.raw} → {line.value}
                {line.basis ? ` · ${line.basis}` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {entry.regionChanged ? (
        <p
          role="status"
          className="mt-3 rounded-sm bg-warning-soft px-3 py-2 text-sm text-warning"
        >
          사진 영역이 변경되었습니다. 입력값은 이전 사진 기준입니다. 새 사진으로
          읽으려면 다시 읽어 입력을 눌러주세요.
        </p>
      ) : null}
      {entry.pendingPayload && entry.save !== "saving" ? (
        <p role="status" className="mt-3 text-sm text-warning">
          저장 여부를 확인하지 못했습니다. 다시 저장을 눌러 결과를 확인하세요.
        </p>
      ) : null}
    </>
  );
}

function photoReviewActions(photos: PhotoRegistrationScreen["photos"]) {
  return {
    confirm: photos.confirmReview,
    resolveReread: photos.resolveReread,
    confirmSharedQuantity: photos.confirmSharedQuantity,
    releaseSharedQuantity: photos.releaseSharedQuantity,
  };
}

/** What has to be looked at on a document photo that is not saved yet. */
export function PhotoReviewList({
  screen,
  entry,
  ...props
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
} & Pick<ComponentProps<typeof SalesSlipReviewList>, "active" | "onActivate">) {
  const { photos } = screen;
  if (!entry.parentId || entry.save === "saved") return null;
  return (
    <SalesSlipReviewList
      form={entry.form}
      disabled={screen.isLocked(entry) || Boolean(entry.pendingPayload)}
      actions={photoReviewActions(photos)}
      {...props}
    />
  );
}

/** What both slip forms, of phones and of wide screens, get from a document photo. */
export function photoSlipForm(
  screen: PhotoRegistrationScreen,
  entry: PhotoEntry,
) {
  const { photos } = screen;
  return {
    form: entry.form,
    mode: "create" as const,
    readOnly: screen.isLocked(entry) || Boolean(entry.pendingPayload),
    errorMessage: entry.error,
    totalAmount: calculateSalesTotal(entry.form.items),
    selectedGroups: selectedSalesGroups(entry.form.items),
    allocationIssue: salesAllocationIssue(
      entry.form.items,
      entry.form.recordOnly,
    ),
    onConfirmReview: photos.confirmReview,
    onConnectGroups: photos.connectGroups,
    onSelectGroups: photos.actions.selectSalesGroups,
    onRemoveGroup: photos.actions.removeSalesGroup,
    onAutomaticAllocation: photos.actions.useAutomaticAllocation,
    onResetAllocation: photos.actions.resetSalesAllocation,
    onAddItem: photos.actions.addSalesItem,
    onAllocationChange: photos.actions.updateAllocation,
    onChange: photos.actions.updateSalesForm,
    onRemoveItem: photos.actions.removeSalesItem,
    onSalesTypeChange: photos.actions.selectSalesType,
    onRecordingModeChange: photos.setRecordingMode,
    onUpdateItem: photos.actions.updateItem,
    onSubmit: (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      void photos.saveSelected();
    },
  };
}

export function PhotoSavedNotice({
  entry,
  className,
}: {
  entry: PhotoEntry;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "bg-accent px-3 py-2.5 text-[0.9375rem] break-keep text-foreground",
        className,
      )}
    >
      전표 #{entry.slipId} 저장 완료. 다른 전표를 선택해 계속 등록하세요.
      {entry.error ? (
        <p className="mt-2 text-destructive">{entry.error}</p>
      ) : null}
    </div>
  );
}

/** Phones: the slip form of a document photo that is not saved yet. */
export function PhotoDocumentForm({
  screen,
  entry,
  ...slots
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
} & Pick<
  ComponentProps<typeof SalesSlipCreateForm>,
  "before" | "after" | "photo"
>) {
  const { photos } = screen;
  return (
    <SalesSlipCreateForm
      key={entry.id}
      {...photoSlipForm(screen, entry)}
      {...slots}
      embedded
      reviewActions={photoReviewActions(photos)}
      saving={screen.isLocked(entry)}
      submitLabel={entry.pendingPayload ? "저장 결과 다시 확인" : "전표 저장"}
      pendingLabel={
        photos.busy === "read" || photos.isRereading(entry)
          ? "전표 읽어 입력 중"
          : photos.busy === "prepare"
            ? screen.regionProcessingLabel
            : photos.busy === "upload"
              ? "사진 추가 중"
              : "저장 중"
      }
      onCancel={screen.requestClose}
    />
  );
}

export function PhotoRegionEditorHost({
  screen,
}: {
  screen: PhotoRegistrationScreen;
}) {
  const { regionOwner, regionEditor } = screen;
  if (!regionOwner || !regionEditor) return null;
  return (
    <SalesSlipRegionEditor
      key={regionOwner.id}
      photo={regionOwner.photo}
      regions={screen.editableRegions}
      selectedId={regionEditor.selectedId}
      busy={screen.photos.busy !== null}
      error={regionOwner.error}
      onApply={screen.applyDocumentRegions}
      onClose={() => screen.setRegionEditor(null)}
    />
  );
}
