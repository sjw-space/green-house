import { Camera, ChevronRight, PenLine } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { cardClassName } from "@/shared/ui/CardFields";
import { DialogFrame } from "@/shared/ui/DialogFrame";

export function SalesSlipRegistrationMethodDialog({
  onSelect,
  onClose,
}: {
  onSelect: (method: "manual" | "photo") => void;
  onClose: () => void;
}) {
  return (
    <DialogFrame
      title="전표 등록"
      context="등록 방법을 선택하세요."
      picking
      returnFocus={() => {}}
      onClose={onClose}
    >
      <div className="grid gap-2.5 lg:grid-cols-2">
        <button
          type="button"
          onClick={() => onSelect("manual")}
          className={cn(
            cardClassName,
            "flex items-center gap-3 p-3.5 text-left hover:bg-[#f9fbf8] focus-visible:outline-2 focus-visible:outline-primary",
          )}
        >
          <PenLine
            className="size-6 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="block min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-foreground">
              직접 입력
            </span>
            <span className="mt-0.5 block text-sm break-keep text-muted-foreground">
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
          className={cn(
            cardClassName,
            "flex items-center gap-3 p-3.5 text-left hover:bg-[#f9fbf8] focus-visible:outline-2 focus-visible:outline-primary",
          )}
        >
          <Camera className="size-6 shrink-0 text-primary" aria-hidden="true" />
          <span className="block min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-foreground">
              사진으로 등록
            </span>
            <span className="mt-0.5 block text-sm break-keep text-muted-foreground">
              여러 전표 사진을 읽고 사진별로 확인해 저장합니다.
            </span>
          </span>
          <ChevronRight
            className="size-5 shrink-0 text-muted-foreground lg:hidden"
            aria-hidden="true"
          />
        </button>
      </div>
    </DialogFrame>
  );
}
