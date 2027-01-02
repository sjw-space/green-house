/**
 * Every colour that is written as a value. Classes and CSS use the names in `app/globals.css`, and
 * `eslint.config.mjs` keeps other files from writing values of their own.
 */

/** Names of `app/globals.css` for what takes a value only. A test keeps the two the same. */
export const THEME_COLORS = {
  foreground: "#17251b",
  "foreground-subtle": "#344138",
  "muted-foreground": "#5f6c63",
  primary: "#14803e",
  warning: "#8a4b00",
  "warning-soft": "#fff1d6",
  destructive: "#a8352c",
  border: "#d7ddd4",
  "map-selected": "#1d62e0",
  "map-selected-soft": "#e3edff",
} as const;

export const WHITE = "#ffffff";

type BlockColor = { fill: string; border: string };

/** Orchid groups as blocks, on a plan of beds and on the farm map. */
export const BLOCK_COLORS = {
  normal: { fill: "#eef5ea", border: "#c3d5c0" },
  warning: { fill: THEME_COLORS["warning-soft"], border: "#d9ae62" },
  abnormal: { fill: "#ffe9e6", border: "#d98f87" },
  /** Sold, discarded, or not among the results of a search. */
  faded: { fill: "#edf0ec", border: "#d6d8d4" },
} as const satisfies Record<string, BlockColor>;

/** For a variety without a colour of its own. */
export const VARIETY_COLORS: BlockColor[] = [
  { fill: "#4f8f86", border: "#2f6f68" },
  { fill: "#2f7f77", border: "#1f625c" },
  { fill: "#9aa36b", border: "#777f4d" },
  { fill: "#76a66f", border: "#568755" },
  { fill: "#5f9b88", border: "#407a69" },
  { fill: "#3f8f6f", border: "#2a6f53" },
  { fill: "#87a760", border: "#688347" },
  { fill: "#4d7f94", border: "#365f72" },
  { fill: "#6f9c72", border: "#507b54" },
  { fill: "#3f8a84", border: "#2b6863" },
  { fill: "#8f9b58", border: "#71783e" },
  { fill: "#579b73", border: "#3d7655" },
];

/** What the colour field of a variety starts with. */
export const NEW_VARIETY_COLOR = VARIETY_COLORS[0].fill;

/** From no age to five years and older. */
export const AGE_COLORS: BlockColor[] = [
  { fill: "#c4b5fd", border: "#a78bfa" },
  { fill: "#a78bfa", border: "#8b5cf6" },
  { fill: "#8b5cf6", border: "#6d28d9" },
  { fill: "#6d28d9", border: "#4c1d95" },
];

/** The varieties a legend does not name. */
export const OTHER_VARIETIES_COLOR: BlockColor = {
  fill: "#94a3b8",
  border: "#64748b",
};

/** The picture under the farm map. */
export const FARM_GROUND_COLORS = {
  grass: "#9fbe72",
  roadside: "#d8aa5f",
  road: "#f0d59a",
  yard: "#ecefe9",
  yardBorder: "#d2d8d1",
  trees: ["#6b9f45", "#4f8538", "#7aaa4f"],
} as const;

const CHART_GREEN = "#16853b";
const CHART_BLUE = "#286aa6";

export const CHART_COLORS = {
  main: CHART_GREEN,
  /** A month that is only partly in the period. */
  partial: "#9fd0ad",
  direct: CHART_GREEN,
  auction: CHART_BLUE,
  /** Beside the two: a quantity, or what was not sold. */
  quiet: "#b9c4bb",
  /** Genera in the order they come, and one for those without. */
  genera: [
    CHART_GREEN,
    CHART_BLUE,
    "#7c4ba2",
    "#c66f00",
    "#b5487a",
    "#2f8c8c",
    "#8a6d1f",
  ],
  noGenus: "#8b968e",
} as const;
