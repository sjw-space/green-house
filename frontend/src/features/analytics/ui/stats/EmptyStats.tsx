import type { ReactNode } from "react";

export function EmptyStats({ children }: { children: ReactNode }) {
  return (
    <p className="flex flex-1 items-center justify-center py-8 text-sm text-muted-foreground">
      {children}
    </p>
  );
}
