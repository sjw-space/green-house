import { useState } from "react";
import type { SalesSlip } from "@/entities/farm/types";
import { useConfirm } from "@/shared/ui/ConfirmDialog";
import { pendingPhotoDocuments } from "../../lib/photoExtractionBatches";
import type { PhotoRegionDraft } from "../../lib/photoRegions";
import { salesReviewCount } from "../../lib/salesPhotoReviews";
import { useSalesSlipPhotoRegistration } from "../../model/useSalesSlipPhotoRegistration";

type Photos = ReturnType<typeof useSalesSlipPhotoRegistration>;
export type PhotoEntry = Photos["entries"][number];

export type PhotoStatus =
  | "regionsNeeded"
  | "regionsReady"
  | "regionProcessing"
  | "regionFailed"
  | "waiting"
  | "reading"
  | "readFailed"
  | "review"
  | "needsAttention"
  | "saving"
  | "saved"
  | "saveUncertain";

/**
 * Screen state of "사진으로 등록" shared by the desktop dialog and the phone screen:
 * the registration hook plus the confirmations, region editor and derived lists around it.
 */
export function usePhotoRegistrationScreen({
  onSaved,
  onClose,
}: {
  onSaved: (slip: SalesSlip) => Promise<void>;
  onClose: () => void;
}) {
  const confirm = useConfirm();
  const photos = useSalesSlipPhotoRegistration(onSaved);
  const [regionEditor, setRegionEditor] = useState<{
    ownerId: string;
    selectedId?: string;
  } | null>(null);
  const [rotations, setRotations] = useState<Record<string, number>>({});
  const selected = photos.selected;
  const remaining = photos.entries.filter(
    (entry) => entry.parentId && entry.save !== "saved",
  ).length;
  const documentsPendingExtraction = pendingPhotoDocuments(
    photos.entries,
    photos.isEdited,
  );
  const originals = photos.entries.filter((entry) => !entry.parentId);
  const documents = photos.entries.filter((entry) => entry.parentId);
  const children = photos.entries.filter(
    (entry) => entry.parentId === selected?.id,
  );
  const parent = photos.entries.find(
    (entry) => entry.id === selected?.parentId,
  );
  const selectedFamily = selected
    ? photos.entries.filter(
        (entry) => entry.id === selected.id || entry.parentId === selected.id,
      )
    : [];
  const cannotRemove = selectedFamily.some(
    (entry) =>
      entry.save !== "draft" ||
      entry.pendingPayload ||
      entry.id === photos.rereadingId,
  );
  const blocking = photos.busy !== null && photos.busy !== "read";
  const regionOwner = photos.entries.find(
    (entry) => entry.id === regionEditor?.ownerId,
  );
  const regionEntries = regionOwner
    ? photos.entries.filter((entry) => entry.parentId === regionOwner.id)
    : [];
  const editableRegions: PhotoRegionDraft[] = regionEntries.flatMap((entry) =>
    entry.region
      ? [
          {
            id: entry.id,
            region: entry.region,
            locked:
              entry.save !== "draft" ||
              Boolean(entry.pendingPayload) ||
              entry.id === photos.rereadingId,
          },
        ]
      : [],
  );
  const regionProcessingMode: "manual" | "automatic" = regionEditor
    ? "manual"
    : "automatic";
  const regionProcessingLabel =
    regionProcessingMode === "manual" ? "전표 사진 만드는 중" : "전표 찾는 중";
  const processingPhotoIds =
    photos.busy === "prepare"
      ? (photos.regionProcessingProgress?.photoIds ??
        (regionEditor ? [regionEditor.ownerId] : []))
      : [];
  const canAddPhotos = photos.busy === null && originals.length < 10;
  const canAutomaticInput =
    photos.busy === null &&
    photos.reading === null &&
    (photos.photosWithoutDocumentRegionsCount > 0 ||
      documentsPendingExtraction.length > 0);

  function openRegionEditor(id?: string) {
    if (!selected || photos.busy) return;
    const ownerId = selected.parentId ?? selected.id;
    setRegionEditor({
      ownerId,
      selectedId: id ?? (selected.parentId ? selected.id : children[0]?.id),
    });
  }

  async function applyDocumentRegions(drafts: PhotoRegionDraft[]) {
    if (!regionOwner) return;
    // Moving or resizing a region keeps what was entered; only removing one loses it.
    const removed = regionEntries.filter(
      (entry) =>
        (entry.recognized || photos.isEdited(entry)) &&
        !drafts.some((draft) => draft.id === entry.id),
    );
    if (
      removed.length &&
      !(await confirm({
        title: `전표 ${removed.length}개를 제거할까요?`,
        description: "제거한 전표의 입력 내용이 사라집니다.",
        confirmLabel: "제거하고 적용",
        tone: "destructive",
      }))
    )
      return;
    if (
      await photos.applyDocumentRegions(
        regionOwner.id,
        drafts,
        Math.max(0, rotations[regionOwner.id] ?? 0),
      )
    )
      setRegionEditor(null);
  }

  async function requestClose() {
    if (blocking) return;
    if (
      (remaining ||
        originals.some(
          (entry) =>
            !photos.entries.some((child) => child.parentId === entry.id),
        )) &&
      !(await confirm({
        title: "저장하지 않은 내용을 버리고 닫을까요?",
        description: "저장하지 않은 사진과 입력 내용이 사라집니다.",
        confirmLabel: "닫기",
        tone: "destructive",
      }))
    )
      return;
    photos.cancelReading();
    onClose();
  }

  async function extractSelectedDocument() {
    if (
      selected &&
      (selected.recognized || photos.isEdited(selected)) &&
      !(await confirm({
        title: "사진을 다시 읽을까요?",
        description:
          "직접 수정한 값은 그대로 두고 나머지를 새로 읽은 값으로 바꿉니다. 수정한 값과 다르게 읽은 항목은 읽기가 끝난 뒤 고를 수 있습니다.",
        confirmLabel: "다시 읽기",
      }))
    )
      return;
    void photos.extractSelectedDocument();
  }

  function automaticInput() {
    void photos.automaticInput(rotations);
  }

  async function detectSelectedRegions() {
    if (!selected) return;
    if (
      children.length &&
      !(await confirm({
        title: "전표를 다시 찾을까요?",
        description: "기존 전표 사진과 입력 내용이 바뀝니다.",
        confirmLabel: "계속",
      }))
    )
      return;
    void photos.detectSelectedPhotoRegions(rotations[selected.id] ?? -1);
  }

  function setRotation(id: string, degrees: number) {
    setRotations((current) => ({ ...current, [id]: degrees }));
  }

  function statusOf(entry: PhotoEntry): PhotoStatus {
    if (!entry.parentId) {
      if (processingPhotoIds.includes(entry.id)) return "regionProcessing";
      if (entry.error) return "regionFailed";
      return photos.entries.some((child) => child.parentId === entry.id)
        ? "regionsReady"
        : "regionsNeeded";
    }
    if (entry.save === "saved") return "saved";
    if (entry.save === "saving") return "saving";
    if (entry.pendingPayload) return "saveUncertain";
    if (entry.read === "reading") return "reading";
    if (entry.read === "failed") return "readFailed";
    if (entry.error) return "needsAttention";
    return entry.read === "ready" ? "review" : "waiting";
  }

  function reviewCountOf(entry: PhotoEntry) {
    return salesReviewCount(entry.form);
  }

  /** Bulk work locks every document; reading one document again locks only that one. */
  function isLocked(entry: PhotoEntry) {
    return photos.busy !== null || photos.isRereading(entry);
  }

  return {
    photos,
    isLocked,
    selected,
    originals,
    documents,
    remaining,
    children,
    parent,
    cannotRemove,
    blocking,
    regionEditor,
    setRegionEditor,
    regionOwner,
    editableRegions,
    regionProcessingMode,
    regionProcessingLabel,
    processingPhotoIds,
    rotations,
    setRotation,
    canAddPhotos,
    canAutomaticInput,
    openRegionEditor,
    applyDocumentRegions,
    requestClose,
    extractSelectedDocument,
    automaticInput,
    detectSelectedRegions,
    statusOf,
    reviewCountOf,
  };
}

export type PhotoRegistrationScreen = ReturnType<
  typeof usePhotoRegistrationScreen
>;
