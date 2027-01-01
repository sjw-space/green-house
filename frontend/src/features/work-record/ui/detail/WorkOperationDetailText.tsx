export function SectionTitle({ children }: { children: string }) {
  return <h3 className="text-sm font-bold lg:font-semibold">{children}</h3>;
}

export function EmptyText({ children }: { children: string }) {
  return (
    <p className="mt-3 text-xs text-muted-foreground lg:mt-1 lg:text-sm">
      {children}
    </p>
  );
}

export function LoadingMessage() {
  return (
    <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground lg:bg-transparent lg:p-0 lg:text-sm">
      실행 내역 확인 중
    </p>
  );
}

export function ErrorMessage({ children }: { children: string }) {
  return (
    <p className="rounded-sm border border-destructive-border bg-destructive-soft p-3 text-xs text-destructive lg:py-2 lg:text-sm">
      {children}
    </p>
  );
}
