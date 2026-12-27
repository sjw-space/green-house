/**
 * Below this width (Tailwind `lg`) screens use the phone layout: the drawer menu, list and detail
 * taking turns, cards instead of tables, and the `ui/mobile/` screens. CSS uses `max-lg:`/`lg:`
 * for the same line.
 */
export const MOBILE_LAYOUT_MAX_WIDTH = 1023.98;
export const MOBILE_LAYOUT_QUERY = `(max-width: ${MOBILE_LAYOUT_MAX_WIDTH}px)`;

/**
 * The layout the server draws first, from the request's user agent; the browser corrects it by
 * width. Null when rotating the device changes the layout (Android tablets), so nothing is drawn.
 * iPads report themselves as a Mac and count as a desktop.
 */
export function guessMobileLayout(userAgent: string | null): boolean | null {
  if (!userAgent) return null;
  if (/Mobi/i.test(userAgent)) return true;
  return /Android/i.test(userAgent) ? null : false;
}
