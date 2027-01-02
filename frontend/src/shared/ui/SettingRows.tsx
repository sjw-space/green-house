import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/** One setting page: its name and what it is for, then its rows. Phones keep it in a card. */
export function SettingSection({
  aside,
  children,
  className,
  description,
  title,
}: {
  /** At the right end of the title, on wide screens only. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  description?: ReactNode;
  title: string;
}) {
  return (
    <section
      className={cn(
        "shrink-0 max-lg:rounded-md max-lg:border max-lg:border-[#d7ddd4] max-lg:bg-white max-lg:p-5 max-lg:shadow-sm",
        className,
      )}
    >
      <SettingTitle aside={aside} description={description} title={title} />
      <div className="max-lg:mt-5 lg:border-t lg:border-border-strong lg:px-5">
        {children}
      </div>
    </section>
  );
}

/** Title line of a setting page. */
export function SettingTitle({
  aside,
  description,
  title,
}: {
  aside?: ReactNode;
  description?: ReactNode;
  title: string;
}) {
  return (
    <header className="flex items-start gap-4 lg:shrink-0 lg:px-5 lg:pt-2.5 lg:pb-3">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold lg:leading-7 lg:font-bold">
          {title}
        </h2>
        {description ? (
          <p className="text-sm break-keep text-[#5c6a60] max-lg:mt-1 lg:text-meta lg:text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {aside ? (
        <div className="ml-auto shrink-0 text-sm leading-7 max-lg:hidden">
          {aside}
        </div>
      ) : null}
    </header>
  );
}

/**
 * One setting on wide screens: its name on the left, the control on the right with its help below.
 * Phones show only the control; what they need to name it goes in `children`.
 */
export function SettingRow({
  children,
  help,
  htmlFor,
  label,
}: {
  children: ReactNode;
  help?: ReactNode;
  /** The control the name belongs to. Without it the name is only for the eye. */
  htmlFor?: string;
  label: string;
}) {
  const labelClass = "min-h-8 text-sm leading-8 font-semibold max-lg:hidden";
  return (
    <div className="lg:grid lg:grid-cols-[10rem_minmax(0,1fr)] lg:items-start lg:border-b lg:border-border-subtle lg:py-2.5 lg:last:border-b-0 xl:grid-cols-[12.5rem_minmax(0,1fr)]">
      {htmlFor ? (
        <label className={labelClass} htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <div className={labelClass} aria-hidden="true">
          {label}
        </div>
      )}
      <div className="min-w-0">
        {children}
        {help ? (
          <p className="pt-0.5 text-meta break-keep text-muted-foreground max-lg:hidden">
            {help}
          </p>
        ) : null}
      </div>
    </div>
  );
}
