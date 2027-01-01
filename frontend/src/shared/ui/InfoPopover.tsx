"use client";

import type { ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui/primitives/popover";

/** 이름 옆의 `?`. 매번 읽을 필요가 없는 설명을 눌렀을 때만 보여준다. */
export function InfoPopover({
  label,
  className,
  children,
}: {
  /** 무엇의 설명인지. 화면 낭독에만 쓴다. */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`${label} 설명`}
        className={cn(
          "relative inline-flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground after:absolute after:-inset-1.5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none max-lg:after:-inset-3",
          className,
        )}
      >
        <CircleHelp className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      {/* Above dialogs, which are at 1000. */}
      <PopoverContent className="z-[1500] w-auto max-w-72 px-3 py-2 text-sm font-normal">
        {children}
      </PopoverContent>
    </Popover>
  );
}
