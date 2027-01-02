"use client";

import { useState } from "react";
import type { BedZone, House, OrchidGroup } from "@/entities/farm/types";
import type {
  CellRange,
  MapCellRangePick,
  MutationPayload,
  OrchidFormDraft,
} from "../../model/types";
import OrchidGroupForm from "./OrchidGroupForm";

export default function OrchidGroupMutationPanel({
  errorMessage,
  house,
  mapCellRangePick,
  mode,
  pasteSourceOrchidGroup,
  resolvedZone,
  saving,
  selectedOrchidGroup,
  onCancel,
  onCreate,
  onEdit,
  onEntered,
  onSyncMapCellRangePick,
}: {
  errorMessage: string | null;
  house: House;
  mapCellRangePick: MapCellRangePick;
  mode: "CREATE" | "EDIT";
  pasteSourceOrchidGroup: OrchidGroup | null;
  resolvedZone: BedZone | null;
  saving: boolean;
  selectedOrchidGroup: OrchidGroup | null;
  onCancel: () => void;
  onCreate: (payload: MutationPayload) => Promise<void>;
  onEdit: (payload: MutationPayload) => Promise<void>;
  /** Something was entered in the form. */
  onEntered: () => void;
  onSyncMapCellRangePick: (range: CellRange) => void;
}) {
  const [createDraft, setCreateDraft] = useState<OrchidFormDraft | null>(null);

  return (
    <OrchidGroupForm
      key={
        mode === "EDIT"
          ? `edit-${selectedOrchidGroup?.id ?? "none"}`
          : `create-${resolvedZone?.id ?? "none"}-${pasteSourceOrchidGroup?.id ?? "empty"}`
      }
      errorMessage={errorMessage}
      draft={mode === "CREATE" ? createDraft : null}
      house={house}
      initialValue={
        mode === "EDIT" ? selectedOrchidGroup : pasteSourceOrchidGroup
      }
      mode={mode}
      saving={saving}
      mapCellRangePick={mapCellRangePick}
      targetZone={resolvedZone}
      onCancel={onCancel}
      onDraftChange={(draft) => {
        onEntered();
        if (mode === "CREATE") setCreateDraft(draft);
      }}
      onSyncMapCellRangePick={onSyncMapCellRangePick}
      onSubmit={
        mode === "EDIT"
          ? onEdit
          : async (payload) => {
              await onCreate(payload);
              setCreateDraft(null);
            }
      }
    />
  );
}
