import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** The names `app/globals.css` adds to the scales, which would pass for colours otherwise. */
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["xxs", "meta"], spacing: ["control"] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
