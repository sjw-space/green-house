"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";

export function InventoryDialogShell({
  children,
  className,
  saving = false,
  title,
  onClose,
  onDiscard,
}: {
  children: ReactNode;
  className?: string;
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
          // Phones: a larger close button beside the title, clear of what follows.
          "max-lg:[&>[data-slot=dialog-close]]:top-3 max-lg:[&>[data-slot=dialog-close]]:right-3 max-lg:[&>[data-slot=dialog-close]]:size-10",
          className,
        )}
      >
        <DialogHeader className="max-lg:mb-2 max-lg:min-h-9 max-lg:justify-center">
          <DialogTitle className="text-base font-bold">{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
