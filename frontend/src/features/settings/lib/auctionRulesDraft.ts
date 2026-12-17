import type { components } from "@/shared/api/generated/openapi";

export type AuctionRules =
  components["schemas"]["AuctionMatchingRulesResponse"];
export type AuctionRulesUpdate = components["schemas"]["UpdateRules"];
export type AuctionHouseScope = components["schemas"]["AuctionHouseScope"];
type HouseRule = components["schemas"]["HouseRule"];
export type GradeField = NonNullable<HouseRule["gradeOrder"]>[number];
export type ResultForm = NonNullable<HouseRule["form"]>;

export const GRADE_FIELDS: GradeField[] = ["VARIETY_SUFFIX", "GRADE", "MEMO"];
export const RESULT_FORMS: ResultForm[] = ["EUMSEONG", "YANGJAE"];
export const GRADE_SLOT_COUNT = 3;

export type AliasRow = { source: string; target: string; genus?: string };
export type MemoRow = { genus: string; source: string; varieties: string };

export type HouseDraft = {
  /** "" means no result sheet form: automatic matching is unsupported. */
  form: ResultForm | "";
  inheritMemo: boolean;
  readMemoVariety: boolean;
  groupByNumberPrefix: boolean;
  /** One entry per rank; "" leaves the rank unused. */
  gradeSlots: (GradeField | "")[];
  /** Printed grades that are not lot grades, lowest first. */
  relativeGrades: string[];
  memoAliases: MemoRow[];
};

export type AuctionRulesDraft = {
  maxRounds: number;
  varietyAliases: AliasRow[];
  genusAliases: AliasRow[];
  printedNames: string[];
  /** Keyed by auction house partner ID. */
  houses: Record<string, HouseDraft>;
};

export type AuctionRuleScope =
  | { kind: "common" }
  | { kind: "house"; house: AuctionHouseScope };

export const COMMON_SCOPE = "common";

const byKorean = (left: string, right: string) =>
  left.localeCompare(right, "ko");

function aliasRows(aliases: Record<string, string> | undefined): AliasRow[] {
  return Object.entries(aliases ?? {})
    .map(([source, target]) => ({ source, target }))
    .sort((left, right) => byKorean(left.source, right.source));
}

/** Settings a house starts with when a form is first chosen for it. */
export function emptyHouseDraft(form: ResultForm | "" = ""): HouseDraft {
  return {
    form,
    inheritMemo: false,
    readMemoVariety: false,
    groupByNumberPrefix: false,
    gradeSlots: ["GRADE", "MEMO", ""],
    relativeGrades: [],
    memoAliases: [],
  };
}

export function toAuctionRulesDraft(rules: AuctionRules): AuctionRulesDraft {
  const houses: Record<string, HouseDraft> = {};
  for (const house of rules.auctionHouses ?? [])
    houses[String(house.partnerId)] = emptyHouseDraft();
  for (const rule of rules.houseRules ?? []) {
    const key = String(rule.auctionHouseId);
    const order = rule.gradeOrder ?? [];
    houses[key] = {
      form: rule.form ?? "",
      inheritMemo: rule.inheritMemo ?? false,
      readMemoVariety: rule.readMemoVariety ?? false,
      groupByNumberPrefix: rule.groupByNumberPrefix ?? false,
      gradeSlots: Array.from(
        { length: GRADE_SLOT_COUNT },
        (_, index) => order[index] ?? "",
      ),
      relativeGrades: [...(rule.relativeGrades ?? [])],
      memoAliases: (rules.memoAliases ?? [])
        .filter((alias) => alias.auctionHouseId === rule.auctionHouseId)
        .map((alias) => ({
          genus: alias.genus ?? "",
          source: alias.source ?? "",
          varieties: (alias.varieties ?? []).join(", "),
        })),
    };
  }
  return {
    maxRounds: rules.maxRounds ?? 1,
    varietyAliases: (rules.varietyAliases ?? [])
      .map((alias) => ({
        source: alias.source ?? "",
        target: alias.target ?? "",
        genus: alias.genus ?? "",
      }))
      .sort(
        (left, right) =>
          byKorean(left.source, right.source) ||
          byKorean(left.genus, right.genus),
      ),
    genusAliases: aliasRows(rules.genusAliases),
    printedNames: [...(rules.printedNamesAllowMemo ?? [])].sort(byKorean),
    houses,
  };
}

export class AuctionRulesDraftError extends Error {}

function isBlankRow(values: string[]) {
  return values.every((value) => !value.trim());
}

function filledAliases(rows: AliasRow[], label: string) {
  const keys = new Set<string>();
  return rows
    .filter((row) => !isBlankRow([row.source, row.target, row.genus ?? ""]))
    .map((row) => {
      const source = row.source.trim();
      const target = row.target.trim();
      const genus = row.genus?.trim() ?? "";
      if (!source || !target)
        throw new AuctionRulesDraftError(
          `${label}의 결과지 표기와 바꿀 이름을 모두 입력해 주세요.`,
        );
      const key = `${source}\u0000${genus}`;
      if (keys.has(key))
        throw new AuctionRulesDraftError(
          `${label}에 같은 결과지 표기가 두 번 있습니다. ${source}`,
        );
      keys.add(key);
      return { source, target, genus };
    });
}

function splitVarieties(value: string) {
  return value
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

/**
 * Builds the save request. Houses without a form are left out, which turns
 * automatic matching off for them. Blank rows are dropped; half-filled rows
 * are reported so nothing is silently discarded. The server validates the rest.
 */
export function toAuctionRulesUpdate(
  rules: AuctionRules,
  draft: AuctionRulesDraft,
  houseNames: Record<string, string> = {},
): AuctionRulesUpdate {
  const supported = Object.entries(draft.houses).filter(
    (entry): entry is [string, HouseDraft & { form: ResultForm }] =>
      entry[1].form !== "",
  );
  const houseRules = supported.map(([key, house]) => {
    const name = houseNames[key] ?? key;
    const gradeOrder = house.gradeSlots.filter(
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
      auctionHouseId: Number(key),
      form: house.form,
      inheritMemo: house.inheritMemo,
      readMemoVariety: house.readMemoVariety,
      groupByNumberPrefix: house.groupByNumberPrefix,
      gradeOrder,
      relativeGrades: house.relativeGrades,
    };
  });
  const memoAliases = supported.flatMap(([key, house]) =>
    house.memoAliases
      .filter((row) => !isBlankRow([row.genus, row.source, row.varieties]))
      .map((row) => {
        const source = row.source.trim();
        if (!source)
          throw new AuctionRulesDraftError(
            `${houseNames[key] ?? key}의 메모 별칭에 메모 원문을 입력해 주세요.`,
          );
        return {
          auctionHouseId: Number(key),
          genus: row.genus.trim() || undefined,
          source,
          varieties: splitVarieties(row.varieties),
        };
      }),
  );
  const genusAliases: Record<string, string> = {};
  for (const alias of filledAliases(draft.genusAliases, "속 별칭"))
    genusAliases[alias.source] = alias.target;
  return {
    version: rules.version ?? 0,
    varietyAliases: filledAliases(draft.varietyAliases, "품종 별칭").map(
      (alias) => ({ ...alias, genus: alias.genus || undefined }),
    ),
    genusAliases,
    memoAliases,
    houseRules,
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
    ...Object.keys(saved.houses).flatMap((key): [unknown, unknown][] => {
      const { memoAliases: savedMemos, ...savedSettings } = saved.houses[key];
      const { memoAliases: draftMemos, ...draftSettings } =
        draft.houses[key] ?? emptyHouseDraft();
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

/** URL key of a house scope: its partner ID. */
export function auctionRuleScopeKey(house: AuctionHouseScope): string {
  return String(house.partnerId);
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
