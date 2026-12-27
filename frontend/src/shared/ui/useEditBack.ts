"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { draftSnapshot } from "@/shared/lib/draftSnapshot";
import { guardMobileDetail } from "@/shared/lib/mobileDetailPanel";
import { useBackLayer } from "@/shared/lib/useBackLayer";
import { DISCARD_EDIT_CONFIRM, useConfirm } from "./confirm";

/**
 * Whether `draft` differs from what it was when `editing` began. A draft that is still loading
 * (null) starts counting once it is there.
 */
export function useDraftChanged(editing: boolean, draft: unknown) {
  const [start, setStart] = useState<string | null>(null);
  const now = editing && draft != null ? draftSnapshot(draft) : null;
  if (!editing && start != null) setStart(null);
  if (editing && start == null && now != null) setStart(now);
  return start != null && now != null && start !== now;
}

/**
 * For editing in place (not in a `Dialog`) on a phone: back ends the editing instead of leaving
 * the screen, and `‹ 목록` leaves it. Both ask before dropping changed input and wait for a save.
 */
export function useEditBack({
  editing,
  changed,
  saving = false,
  onDiscard,
}: {
  editing: boolean;
  changed: boolean;
  saving?: boolean;
  /** Ends the editing and drops the input, like the form's own 취소. */
  onDiscard: () => void;
}) {
  const confirm = useConfirm();

  /** Resolves to whether the editing has ended. */
  async function end() {
    if (saving) return false;
    if (changed && !(await confirm(DISCARD_EDIT_CONFIRM))) return false;
    onDiscard();
    return true;
  }

  useBackLayer(editing, () => void end());

  const guard = useEffectEvent(end);
  useEffect(() => {
    if (editing) return guardMobileDetail(() => guard());
  }, [editing]);
}
