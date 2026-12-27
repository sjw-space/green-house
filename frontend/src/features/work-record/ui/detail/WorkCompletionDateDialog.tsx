"use client";

import { useState } from "react";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { Button } from "@/shared/ui/primitives/button";

export function WorkCompletionDateDialog({
  title,
  description,
  onClose,
  onConfirm,
}: {
  title: string;
  description: string;
  onClose: () => void;
  onConfirm: (completedDate: string) => void;
}) {
  const { businessDate } = useRuntimeContext();
  const [completedDate, setCompletedDate] = useState(businessDate);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="z-[1401] max-w-sm rounded-lg shadow-2xl"
        overlayClassName="z-[1400] bg-black/45"
        phoneSheet={{ title }}
        showCloseButton={false}
      >
        <header className="flex items-start justify-between gap-3 border-b p-4 max-lg:border-0 max-lg:pt-0 max-lg:pb-0">
          <div>
            <DialogTitle className="font-bold text-foreground max-lg:hidden">
              {title}
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted-foreground">
              {description}
            </DialogDescription>
          </div>
          <DialogClose
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#d9dfda] text-[#435047] max-lg:hidden"
            aria-label="닫기"
          >
            ×
          </DialogClose>
        </header>
        <div className="p-4">
          <label className="block text-sm font-semibold text-[#435047]">
            완료일
            <input
              className="mt-1 w-full rounded-md border border-input bg-white px-3 py-2 font-normal"
              max={businessDate}
              required
              type="date"
              value={completedDate}
              onChange={(event) => setCompletedDate(event.target.value)}
            />
          </label>
        </div>
        <DialogActions flush className="flex justify-end gap-2 border-t p-4">
          <Button
            variant="outline"
            className="max-lg:hidden"
            type="button"
            onClick={onClose}
          >
            취소
          </Button>
          <Button
            disabled={!completedDate}
            type="button"
            onClick={() => {
              onConfirm(completedDate);
              onClose();
            }}
          >
            완료 처리
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
