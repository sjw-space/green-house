import { defineConfig, globalIgnores } from "eslint/config";
import { readdirSync } from "node:fs";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const featureNames = readdirSync(new URL("./src/features", import.meta.url), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const featureBoundaryConfigs = featureNames.map((featureName) => ({
  name: `greenhouse/feature-boundary/${featureName}`,
  files: [`src/features/${featureName}/**/*.{js,jsx,ts,tsx}`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: "^@/(?:app|widgets)/",
            message: "features may not depend on app or widgets",
          },
          {
            regex: `^@/features/(?!${featureName}(?:/|$))[^/]+/.+`,
            message: "import another feature through its public index",
          },
        ],
      },
    ],
  },
}));

/** How windows are placed and stacked. */
const windowRules = [
  ...[
    "Literal[value=/(^|[\\s:])-?translate-/]",
    "TemplateElement[value.raw=/(^|[\\s:])-?translate-/]",
  ].map((classNames) => ({
    selector: `JSXOpeningElement:matches([name.name="DialogContent"], [name.object.name="DialogPrimitive"][name.property.name="Content"]) ${classNames}`,
    message:
      "Place windows by inset and margin: under translate the fixed menus of react-select open away from their field.",
  })),
  ...[
    "Literal[value=/(^|[\\s:])z-(\\[|\\d)/]",
    "TemplateElement[value.raw=/(^|[\\s:])z-(\\[|\\d)/]",
  ].map((classNames) => ({
    selector: `JSXOpeningElement:matches([name.name="DialogContent"], [name.name="SheetContent"]) ${classNames}`,
    message:
      "Windows share one z-index: the one opened last is on top. A number of its own puts a later window behind it.",
  })),
];

/** Colours go by the names in globals.css, or come from shared/config/colors.ts. */
const COLOR_VALUE =
  "(^|[^&\\w])#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\\w-])";
const PALETTE_CLASS =
  "-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\\d{2,3}\\b";
const colorRules = [COLOR_VALUE, PALETTE_CLASS].flatMap((pattern) =>
  [
    `Literal[value=/${pattern}/]`,
    `TemplateElement[value.raw=/${pattern}/]`,
  ].map((selector) => ({
    selector,
    message:
      "Use a colour name from app/globals.css. What needs a value takes it from shared/config/colors.ts.",
  })),
);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    name: "greenhouse/app-feature-public-api",
    files: ["src/app/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/features/[^/]+/.+",
              message:
                "app routes must import features through their public index",
            },
          ],
        },
      ],
    },
  },
  {
    name: "greenhouse/shared-layer-boundary",
    files: ["src/shared/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/(?:app|features|entities|widgets)/",
              message: "shared may not depend on higher application layers",
            },
          ],
        },
      ],
    },
  },
  {
    name: "greenhouse/entity-layer-boundary",
    files: ["src/entities/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/(?:app|features|widgets)/",
              message: "entities may not depend on app, features, or widgets",
            },
          ],
        },
      ],
    },
  },
  {
    name: "greenhouse/widget-layer-boundary",
    files: ["src/widgets/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/app/",
              message: "widgets may not depend on app routes",
            },
            {
              regex: "^@/features/[^/]+/.+",
              message:
                "widgets must import features through their public index",
            },
          ],
        },
      ],
    },
  },
  {
    name: "greenhouse/windows-and-colors",
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": ["error", ...windowRules, ...colorRules],
    },
  },
  {
    // The A5 sheet has the colours of paper. The rest is off, for developers only, or to be redrawn.
    name: "greenhouse/own-colors",
    files: [
      "src/shared/config/colors.ts",
      "src/features/sales/ui/slips/SalesSlipPrintDialog.tsx",
      "src/features/sales/ui/partners/PartnerSettlement*.tsx",
      "src/features/sales/ui/payment/**/*.tsx",
      "src/features/sales/ui/auction/{ManualPayment,AuctionSettlement}*.tsx",
      "src/features/orchid-management/ui/components/{BedPrecision*,SelectedZoneInfo}.tsx",
      "src/features/work-record/ui/detail/WorkOperation{Flow,}Graph*.tsx",
      "src/features/mutation-lab/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-syntax": ["error", ...windowRules],
    },
  },
  {
    name: "greenhouse/intentionally-unused",
    rules: {
      // A leading underscore marks a value kept on purpose (e.g. a deprecated prop).
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
        },
      ],
    },
  },
  ...featureBoundaryConfigs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/shared/api/generated/openapi.d.ts",
  ]),
]);

export default eslintConfig;
