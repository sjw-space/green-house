"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { ConfirmContext, type Confirm, type ConfirmOptions } from "./confirm";

export {
  DISCARD_DRAFT_CONFIRM,
  useConfirm,
  type ConfirmOptions,
} from "./confirm";

type PendingConfirm = ConfirmOptions & { resolve: (value: boolean) => void };

/**
 * Promise-based replacement for window.confirm. It can be opened while a form dialog is still open:
 * the window opened last is on top.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const settle = useCallback((value: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    current?.resolve(value);
  }, []);

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise<boolean>((resolve) => {
        // A newer request supersedes one still waiting for an answer.
        pendingRef.current?.resolve(false);
        const next = { ...options, resolve };
        pendingRef.current = next;
        const focused = document.activeElement;
        opener.current = focused instanceof HTMLElement ? focused : null;
        setPending(next);
      }),
    [],
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={pending != null}
        onOpenChange={(open) => {
          if (!open) settle(false);
        }}
      >
        {pending ? (
          <DialogContent
            className="flex max-h-[calc(100dvh-2rem)] max-w-sm flex-col overflow-hidden rounded-md bg-panel"
            showCloseButton={false}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              // Back to the form that asked, unless it went away or the focus already went on.
              if (document.activeElement === document.body)
                opener.current?.focus();
            }}
            {...(pending.description ? {} : { "aria-describedby": undefined })}
          >
            <DialogTitle className="px-5 pt-4 text-[15px] leading-[22px] font-bold break-keep text-foreground">
              {pending.title}
            </DialogTitle>
            {pending.description ? (
              <DialogDescription className="min-h-0 overflow-y-auto px-5 pt-1.5 text-sm break-keep whitespace-pre-line text-label">
                {pending.description}
              </DialogDescription>
            ) : null}
            <div className="flex shrink-0 items-center justify-end gap-1 px-4 pt-4 pb-4 max-lg:gap-2 max-lg:px-3 max-lg:pb-3 [&>button]:rounded-sm max-lg:[&>button]:h-12 max-lg:[&>button]:flex-1 max-lg:[&>button]:text-base lg:[&>button]:h-10 lg:[&>button]:text-[15px]">
              <Button
                variant="ghost"
                className="hover:bg-track max-lg:border max-lg:border-input max-lg:bg-white"
                onClick={() => settle(false)}
              >
                {pending.phoneCancelLabel ? (
                  <>
                    <span className="lg:hidden">
                      {pending.phoneCancelLabel}
                    </span>
                    <span className="max-lg:hidden">
                      {pending.cancelLabel ?? "취소"}
                    </span>
                  </>
                ) : (
                  (pending.cancelLabel ?? "취소")
                )}
              </Button>
              <Button
                variant={
                  pending.tone === "destructive" ? "destructive" : "default"
                }
                onClick={() => settle(true)}
              >
                {pending.confirmLabel ?? "확인"}
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </ConfirmContext.Provider>
  );
}
