"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";

export function InventoryDialogShell({
  children,
  className,
  phoneBack,
  phoneShape = "screen",
  saving = false,
  title,
  onClose,
  onDiscard,
}: {
  children: ReactNode;
  className?: string;
  /** What `‹` returns to on phones. */
  phoneBack?: string;
  phoneShape?: "screen" | "sheet";
  saving?: boolean;
  title: string;
  onClose: () => void;
  onDiscard?: () => void;
}) {
  return (
    <Dialog
      open
      saving={saving}
      confirmDiscard
      onDiscard={onDiscard}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className={cn(
          "max-h-[calc(100dvh-2rem)] max-w-xl overflow-y-auto rounded-md p-5",
          className,
        )}
        {...(phoneShape === "sheet"
          ? { phoneSheet: { title } }
          : { phoneScreen: { title, back: phoneBack } })}
      >
        <DialogHeader className="max-lg:hidden">
          <DialogTitle className="text-base font-bold">{title}</DialogTitle>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
      </DialogContent>
    </Dialog>
  );
}
