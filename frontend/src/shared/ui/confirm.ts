"use client";

import { createContext, useContext, type ReactNode } from "react";

/* Apart from `ConfirmDialog`, so that `primitives/dialog` can ask without importing itself. */

export type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** On phones, in place of `cancelLabel`. */
  phoneCancelLabel?: string;
  tone?: "default" | "destructive";
};

export type Confirm = (options: ConfirmOptions) => Promise<boolean>;

export const ConfirmContext = createContext<Confirm | null>(null);

export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) {
    throw new Error("ConfirmProvider가 없습니다.");
  }
  return confirm;
}

export const DISCARD_DRAFT_CONFIRM: ConfirmOptions = {
  title: "작성 중인 내용을 버리고 닫을까요?",
  description: "입력한 내용은 저장되지 않습니다.",
  confirmLabel: "닫기",
  phoneCancelLabel: "계속 작성",
  tone: "destructive",
};

export const DISCARD_EDIT_CONFIRM: ConfirmOptions = {
  title: "수정한 내용을 버릴까요?",
  description: "바꾼 내용은 저장되지 않습니다.",
  confirmLabel: "버리기",
  cancelLabel: "계속 수정",
  tone: "destructive",
};
