"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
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
 * Promise-based replacement for window.confirm. The dialog stacks above other
 * Radix dialogs, so it can be opened while a form dialog is still open.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);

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
            className="z-[1501] max-w-sm rounded-md p-5"
            overlayClassName="z-[1500]"
            showCloseButton={false}
            {...(pending.description ? {} : { "aria-describedby": undefined })}
          >
            <DialogHeader className="pr-0">
              <DialogTitle className="text-base font-bold text-foreground">
                {pending.title}
              </DialogTitle>
              {pending.description ? (
                <DialogDescription className="text-sm whitespace-pre-line text-muted-foreground">
                  {pending.description}
                </DialogDescription>
              ) : null}
            </DialogHeader>
            <DialogFooter className="mt-5 max-lg:[&>button]:h-12 max-lg:[&>button]:flex-1 max-lg:[&>button]:text-base">
              <Button variant="outline" onClick={() => settle(false)}>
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
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </ConfirmContext.Provider>
  );
}
