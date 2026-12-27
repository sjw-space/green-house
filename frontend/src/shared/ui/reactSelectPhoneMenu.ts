import type { CSSObjectWithLabel } from "react-select";
import { MOBILE_LAYOUT_QUERY } from "@/shared/config/mobileLayout";

/** react-select puts a fixed menu in a z-index 1 wrapper, which sticky save bars then cover. */
export const menuAboveBars = {
  menuPortal: (base: CSSObjectWithLabel) => ({ ...base, zIndex: 1300 }),
};

/**
 * Phones: moves the field near the top when its menu opens, so the options are not under the
 * keyboard or off the screen. Mark the field's wrapper with `data-select-field`.
 */
export function revealSelectOnPhone(inputId: string) {
  if (!window.matchMedia(MOBILE_LAYOUT_QUERY).matches) return;
  const field = document
    .getElementById(inputId)
    ?.closest<HTMLElement>("[data-select-field]");
  if (field && field.getBoundingClientRect().top > window.innerHeight * 0.25)
    field.scrollIntoView({ block: "start" });
}
