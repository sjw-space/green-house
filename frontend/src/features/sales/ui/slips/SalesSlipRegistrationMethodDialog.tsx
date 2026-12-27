import { Camera, ChevronRight, PenLine } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/shared/ui/primitives/dialog";

export function SalesSlipRegistrationMethodDialog({
  onSelect,
  onClose,
}: {
  onSelect: (method: "manual" | "photo") => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="max-w-xl rounded-md p-5"
        phoneSheet={{ title: "전표 등록" }}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <DialogTitle className="pr-10 text-xl font-semibold text-foreground max-lg:hidden">
          전표 등록
        </DialogTitle>
        <DialogDescription className="mt-2 text-sm text-[#5c6a60] max-lg:hidden">
          등록 방법을 선택하세요.
        </DialogDescription>
        <div className="mt-5 grid gap-3 max-lg:mt-0 max-lg:gap-2 max-lg:overflow-y-auto max-lg:px-4 max-lg:pt-1 max-lg:pb-[max(1.125rem,env(safe-area-inset-bottom))] lg:grid-cols-2">
          <button
            type="button"
            onClick={() => onSelect("manual")}
            className="rounded-md border border-[#cfe0d2] p-4 text-left hover:bg-[#f5fbf5] focus-visible:outline-2 focus-visible:outline-primary max-lg:flex max-lg:items-center max-lg:gap-3"
          >
            <PenLine
              className="mb-3 h-6 w-6 text-[#10783a] max-lg:mb-0 max-lg:shrink-0"
              aria-hidden="true"
            />
            <span className="block max-lg:min-w-0 max-lg:flex-1">
              <span className="block text-base font-bold text-foreground">
                직접 입력
              </span>
              <span className="mt-2 block text-sm text-[#5c6a60] max-lg:mt-0.5">
                거래처와 판매 품목을 직접 입력합니다.
              </span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground lg:hidden"
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={() => onSelect("photo")}
            className="rounded-md border border-[#cfe0d2] p-4 text-left hover:bg-[#f5fbf5] focus-visible:outline-2 focus-visible:outline-primary max-lg:flex max-lg:items-center max-lg:gap-3"
          >
            <Camera
              className="mb-3 h-6 w-6 text-[#10783a] max-lg:mb-0 max-lg:shrink-0"
              aria-hidden="true"
            />
            <span className="block max-lg:min-w-0 max-lg:flex-1">
              <span className="block text-base font-bold text-foreground">
                사진으로 등록
              </span>
              <span className="mt-2 block text-sm text-[#5c6a60] max-lg:mt-0.5">
                여러 전표 사진을 읽고 사진별로 확인해 저장합니다.
              </span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground lg:hidden"
              aria-hidden="true"
            />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
