import { ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { cardClassName } from "@/shared/ui/CardFields";
import { DialogFrame } from "@/shared/ui/DialogFrame";

const methods = [
  {
    method: "manual",
    title: "직접 입력",
    text: "거래처와 판매 품목을 직접 입력합니다.",
  },
  {
    method: "photo",
    title: "사진으로 등록",
    text: "여러 전표 사진을 읽고 사진별로 확인해 저장합니다.",
  },
] as const;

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
      <div className="grid gap-3 lg:grid-cols-2">
        {methods.map(({ method, title, text }) => (
          <button
            key={method}
            type="button"
            onClick={() => onSelect(method)}
            className={cn(
              cardClassName,
              "flex items-center gap-3 px-3.5 py-3 text-left hover:bg-panel focus-visible:outline-2 focus-visible:outline-primary",
            )}
          >
            <span className="block min-w-0 flex-1">
              <span className="block text-[0.9375rem] font-semibold text-foreground">
                {title}
              </span>
              <span className="mt-0.5 block text-meta break-keep text-muted-foreground">
                {text}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-foreground-subtle"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </DialogFrame>
  );
}
