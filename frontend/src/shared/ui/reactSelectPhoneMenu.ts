import type { CSSObjectWithLabel } from "react-select";
import { MOBILE_LAYOUT_QUERY } from "@/shared/config/mobileLayout";

/** So that a name and what follows it fit on one line. */
const MENU_WIDTH = "min(20rem, 100vw - 1.5rem)";

/**
 * For the wrapper that react-select puts around a fixed menu.
 * - Its z-index is 1, which sticky save bars then cover.
 * - It is as wide as the field. In a narrow field, such as a cell of a table, the list is wider than
 *   that, and moves to the left when it would pass the edge of the screen.
 */
export const menuAboveBars = {
  menuPortal: (base: CSSObjectWithLabel) => ({
    ...base,
    zIndex: 1300,
    left: `min(${base.left}px, 100vw - 0.75rem - max(${base.width}px, ${MENU_WIDTH}))`,
    minWidth: MENU_WIDTH,
  }),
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
