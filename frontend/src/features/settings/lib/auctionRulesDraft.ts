import type { components } from "@/shared/api/generated/openapi";

export type AuctionRules =
  components["schemas"]["AuctionMatchingRulesResponse"];
export type AuctionRulesUpdate = components["schemas"]["UpdateRules"];
export type AuctionHouseScope = components["schemas"]["AuctionHouseScope"];
export type GradeField = NonNullable<
  components["schemas"]["MarketRule"]["gradeOrder"]
>[number];

export const GRADE_FIELDS: GradeField[] = ["VARIETY_SUFFIX", "GRADE", "MEMO"];
export const GRADE_SLOT_COUNT = 3;

export type AliasRow = { source: string; target: string };
export type MemoRow = { genus: string; source: string; varieties: string };

export type MarketDraft = {
  inheritMemo: boolean;
  readMemoVariety: boolean;
  /** One entry per rank; "" leaves the rank unused. */
  gradeSlots: (GradeField | "")[];
  ignoredPrintedGrades: string[];
  memoAliases: MemoRow[];
};

export type AuctionRulesDraft = {
  maxRounds: number;
  varietyAliases: AliasRow[];
  genusAliases: AliasRow[];
  printedNames: string[];
  /** Keyed by the rule market the server returned. */
  markets: Record<string, MarketDraft>;
};

export type AuctionRuleScope =
  | { kind: "common" }
  | { kind: "house"; house: AuctionHouseScope };

export const COMMON_SCOPE = "common";

function aliasRows(aliases: Record<string, string> | undefined): AliasRow[] {
  return Object.entries(aliases ?? {})
    .map(([source, target]) => ({ source, target }))
    .sort((left, right) => left.source.localeCompare(right.source, "ko"));
}

export function toAuctionRulesDraft(rules: AuctionRules): AuctionRulesDraft {
  const markets: Record<string, MarketDraft> = {};
  for (const market of rules.markets ?? []) {
    const key = market.market ?? "";
    const order = market.gradeOrder ?? [];
    markets[key] = {
      inheritMemo: market.inheritMemo ?? false,
      readMemoVariety: market.readMemoVariety ?? false,
      gradeSlots: Array.from(
        { length: GRADE_SLOT_COUNT },
        (_, index) => order[index] ?? "",
      ),
      ignoredPrintedGrades: [...(market.ignoredPrintedGrades ?? [])].sort(),
      memoAliases: (rules.memoAliases ?? [])
        .filter((alias) => alias.market === key)
        .map((alias) => ({
          genus: alias.genus ?? "",
          source: alias.source ?? "",
          varieties: (alias.varieties ?? []).join(", "),
        })),
    };
  }
  return {
    maxRounds: rules.maxRounds ?? 1,
    varietyAliases: aliasRows(rules.varietyAliases),
    genusAliases: aliasRows(rules.genusAliases),
    printedNames: [...(rules.printedNamesAllowMemo ?? [])].sort((a, b) =>
      a.localeCompare(b, "ko"),
    ),
    markets,
  };
}

export class AuctionRulesDraftError extends Error {}

function isBlankRow(values: string[]) {
  return values.every((value) => !value.trim());
}

function toAliasMap(rows: AliasRow[], label: string) {
  const aliases: Record<string, string> = {};
  for (const row of rows) {
    if (isBlankRow([row.source, row.target])) continue;
    const source = row.source.trim();
    const target = row.target.trim();
    if (!source || !target)
      throw new AuctionRulesDraftError(
        `${label}의 결과지 표기와 바꿀 이름을 모두 입력해 주세요.`,
      );
    if (Object.hasOwn(aliases, source))
      throw new AuctionRulesDraftError(
        `${label}에 같은 결과지 표기가 두 번 있습니다. ${source}`,
      );
    aliases[source] = target;
  }
  return aliases;
}

function splitVarieties(value: string) {
  return value
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

/**
 * Builds the save request. Blank rows are dropped; half-filled rows are
 * reported so nothing is silently discarded. The server validates the rest.
 */
export function toAuctionRulesUpdate(
  rules: AuctionRules,
  draft: AuctionRulesDraft,
  marketNames: Record<string, string> = {},
): AuctionRulesUpdate {
  const markets = (rules.markets ?? []).map((market) => {
    const key = market.market ?? "";
    const value = draft.markets[key];
    const name = marketNames[key] ?? key;
    const gradeOrder = value.gradeSlots.filter(
      (slot): slot is GradeField => slot !== "",
    );
    if (gradeOrder.length === 0)
      throw new AuctionRulesDraftError(
        `${name}의 규격 열 읽는 순서를 하나 이상 골라 주세요.`,
      );
    if (new Set(gradeOrder).size !== gradeOrder.length)
      throw new AuctionRulesDraftError(
        `${name}의 규격 열 읽는 순서에 같은 열이 두 번 있습니다.`,
      );
    return {
      market: key,
      inheritMemo: value.inheritMemo,
      readMemoVariety: value.readMemoVariety,
      gradeOrder,
      ignoredPrintedGrades: value.ignoredPrintedGrades,
    };
  });
  const editedMarkets = new Set(markets.map((market) => market.market));
  const memoAliases = [
    // Aliases of markets without rules are not shown, so keep them as they are.
    ...(rules.memoAliases ?? [])
      .filter((alias) => !editedMarkets.has(alias.market ?? ""))
      .map((alias) => ({
        market: alias.market ?? "",
        genus: alias.genus ?? undefined,
        source: alias.source ?? "",
        varieties: alias.varieties ?? [],
      })),
    ...markets.flatMap((market) =>
      draft.markets[market.market].memoAliases
        .filter((row) => !isBlankRow([row.genus, row.source, row.varieties]))
        .map((row) => {
          const source = row.source.trim();
          if (!source)
            throw new AuctionRulesDraftError(
              `${marketNames[market.market] ?? market.market}의 메모 별칭에 메모 원문을 입력해 주세요.`,
            );
          return {
            market: market.market,
            genus: row.genus.trim() || undefined,
            source,
            varieties: splitVarieties(row.varieties),
          };
        }),
    ),
  ];
  return {
    version: rules.version ?? 0,
    varietyAliases: toAliasMap(draft.varietyAliases, "품종 별칭"),
    genusAliases: toAliasMap(draft.genusAliases, "속 별칭"),
    memoAliases,
    markets,
    printedNamesAllowMemo: draft.printedNames,
    maxRounds: draft.maxRounds,
  };
}

/** Number of rule groups that differ from the saved rules. */
export function countDraftChanges(
  rules: AuctionRules,
  draft: AuctionRulesDraft,
): number {
  const saved = toAuctionRulesDraft(rules);
  const groups: [unknown, unknown][] = [
    [saved.maxRounds, draft.maxRounds],
    [saved.varietyAliases, draft.varietyAliases],
    [saved.genusAliases, draft.genusAliases],
    [saved.printedNames, draft.printedNames],
    ...Object.keys(saved.markets).flatMap((key): [unknown, unknown][] => {
      const { memoAliases: savedMemos, ...savedSettings } = saved.markets[key];
      const { memoAliases: draftMemos, ...draftSettings } = draft.markets[key];
      return [
        [savedSettings, draftSettings],
        [savedMemos, draftMemos],
      ];
    }),
  ];
  return groups.filter(
    ([left, right]) => JSON.stringify(left) !== JSON.stringify(right),
  ).length;
}

/** URL key of a scope: the partner ID, or the rule market when no partner maps to it. */
export function auctionRuleScopeKey(house: AuctionHouseScope): string {
  return house.partnerId != null
    ? String(house.partnerId)
    : `market:${house.market ?? ""}`;
}

/** Reads `?scope=` against the houses the server listed. */
export function resolveAuctionRuleScope(
  value: string | null,
  houses: AuctionHouseScope[],
): AuctionRuleScope {
  if (value && value !== COMMON_SCOPE) {
    const house = houses.find(
      (candidate) => auctionRuleScopeKey(candidate) === value,
    );
    if (house) return { kind: "house", house };
  }
  return { kind: "common" };
}
