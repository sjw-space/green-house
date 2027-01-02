import * as React from "react";
import { cn } from "@/shared/lib/cn";
import { controlClassName } from "./input";

/** The select inside `root` whose list is open and drawn by the page, not by the system. */
function openSelect(root: ParentNode | null) {
  return root && CSS.supports("selector(:open)")
    ? root.querySelector("select:open")
    : null;
}

/** A window blocks scrolling around itself, and takes this list for a part of what is around. */
function keepScrollInList(event: React.SyntheticEvent<HTMLSelectElement>) {
  if (openSelect(event.currentTarget.parentNode) === event.currentTarget)
    event.stopPropagation();
}

/**
 * Native select keeps the OS picker, which is easier on touch devices and for
 * older users than a custom listbox.
 *
 * `drawn` gives one outside a box (CardFields) the arrow and the list of those in one, on wide
 * screens only (`globals.css`).
 */
function NativeSelect({
  className,
  drawn = false,
  ...props
}: React.ComponentProps<"select"> & { drawn?: boolean }) {
  return (
    <select
      data-slot="native-select"
      data-control
      data-drawn={drawn || undefined}
      className={cn(controlClassName, "h-10", className)}
      onWheel={keepScrollInList}
      onTouchMove={keepScrollInList}
      {...props}
    />
  );
}

export { NativeSelect, openSelect };
