export function SectionTitle({ children }: { children: string }) {
  return <h3 className="text-sm font-semibold max-lg:text-base">{children}</h3>;
}

export function EmptyText({ children }: { children: string }) {
  return <p className="mt-1 text-sm text-muted-foreground">{children}</p>;
}

export function LoadingMessage() {
  return <p className="text-sm text-muted-foreground">실행 내역 확인 중</p>;
}

export function ErrorMessage({ children }: { children: string }) {
  return (
    <p className="rounded-sm border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive">
      {children}
    </p>
  );
}
