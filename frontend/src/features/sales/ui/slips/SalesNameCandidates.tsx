import { cn } from "@/shared/lib/cn";
import type { SalesNameCandidate } from "../../model/types";

/** Registered names close to the written one. Nothing is chosen until the person presses one. */
export function SalesNameCandidates({
  candidates,
  label,
  disabled,
  className,
  onSelect,
}: {
  candidates?: SalesNameCandidate[];
  label: string;
  disabled: boolean;
  className?: string;
  onSelect: (candidate: SalesNameCandidate) => void;
}) {
  if (!candidates?.length) return null;
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      <span className="text-xs text-[#526158]">비슷한 등록 이름</span>
      {candidates.map((candidate) => (
        <button
          key={candidate.id}
          type="button"
          disabled={disabled}
          className="h-7 rounded-md border border-input bg-white px-2.5 text-xs font-semibold text-[#29422e] hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 max-lg:h-11 max-lg:px-3 max-lg:text-sm"
          onClick={() => onSelect(candidate)}
        >
          {candidate.name}
          {candidate.genus ? ` / ${candidate.genus}` : ""}
        </button>
      ))}
    </div>
  );
}
