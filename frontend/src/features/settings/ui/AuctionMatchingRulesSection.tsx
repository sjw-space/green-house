"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/shared/api/error";
import { backLayers } from "@/shared/lib/backLayers";
import { cn } from "@/shared/lib/cn";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { Button } from "@/shared/ui/primitives/button";
import { useEditBack } from "@/shared/ui/useEditBack";
import {
  AuctionRulesDraftError,
  auctionRuleScopeKey,
  COMMON_SCOPE,
  countDraftChanges,
  emptyHouseDraft,
  resolveAuctionRuleScope,
  toAuctionRulesDraft,
  toAuctionRulesUpdate,
  type AuctionRules,
} from "../lib/auctionRulesDraft";
import {
  changedHouseLinks,
  toHouseLinksDraft,
  toHouseLinksUpdate,
  type HouseLinksEdit,
} from "../lib/auctionHouseLinksDraft";
import {
  useAuctionHouseSettings,
  useSaveAuctionHouseSettings,
} from "../model/useAuctionHouseSettings";
import { useAuctionMatchingRules } from "../model/useAuctionMatchingRules";
import {
  COMMON_RULE_STAGES,
  CommonRulesPanel,
  HouseRulesPanel,
  houseRuleStages,
  type HouseLinksState,
} from "./auction-rules/AuctionRulePanels";
import { RuleHelpContainer, RuleStageNav } from "./auction-rules/RuleStages";

const RULES_CHANGED = "AUCTION_MATCHING_RULES_CHANGED";

export function AuctionMatchingRulesSection() {
  const { rules, save } = useAuctionMatchingRules();
  return (
    // Phones: 16px inputs and selects keep iOS from zooming in on focus.
    <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-md border border-[#d7ddd4] bg-white shadow-sm max-lg:[&_input]:text-base max-lg:[&_select]:text-base">
      {rules.isPending ? (
        <p role="status" className="p-5 text-sm text-muted-foreground">
          규칙을 불러오고 있습니다.
        </p>
      ) : rules.error ? (
        <p role="alert" className="p-5 text-sm text-[#9b341e]">
          {rules.error.message}
        </p>
      ) : (
        <RulesEditor
          key={rules.data.version}
          rules={rules.data}
          saving={save.isPending}
          saveError={save.error}
          refreshing={rules.isFetching}
          onSave={(payload) => save.mutate(payload)}
          onReload={() => {
            save.reset();
            void rules.refetch();
          }}
        />
      )}
    </section>
  );
}

function RulesEditor({
  rules,
  saving,
  saveError,
  refreshing,
  onSave,
  onReload,
}: {
  rules: AuctionRules;
  saving: boolean;
  saveError: Error | null;
  refreshing: boolean;
  onSave: (payload: ReturnType<typeof toAuctionRulesUpdate>) => void;
  onReload: () => void;
}) {
  const houses = rules.auctionHouses ?? [];
  const writeSearchParams = useUrlSearchParamsWriter();
  const scope = resolveAuctionRuleScope(useSearchParams().get("scope"), houses);
  const [draft, setDraft] = useState(() => toAuctionRulesDraft(rules));
  const [draftError, setDraftError] = useState("");
  const [scrollArea, setScrollArea] = useState<HTMLDivElement | null>(null);
  const [linkEdits, setLinkEdits] = useState<Record<string, HouseLinksEdit>>(
    {},
  );
  const saveLinks = useSaveAuctionHouseSettings();
  const ruleChanges = countDraftChanges(rules, draft);
  const pendingLinks = changedHouseLinks(linkEdits);
  const changes = ruleChanges + pendingLinks.length;
  const busy = saving || saveLinks.isPending;
  function revert() {
    setDraftError("");
    saveLinks.reset();
    setDraft(toAuctionRulesDraft(rules));
    setLinkEdits({});
  }
  // The changes are the whole screen's, so dropping them also leaves it.
  useEditBack({
    editing: changes > 0,
    changed: true,
    saving: busy,
    onDiscard: () => {
      revert();
      backLayers().leaveEntry();
    },
  });
  const conflict =
    saveError instanceof ApiError && saveError.code === RULES_CHANGED;
  const houseNames = Object.fromEntries(
    houses.map((house) => [auctionRuleScopeKey(house), house.name ?? ""]),
  );

  function selectScope(value: string) {
    writeSearchParams((params) => {
      if (value === COMMON_SCOPE) params.delete("scope");
      else params.set("scope", value);
    });
  }

  // Links go first: they are saved per house without a version, and the rules
  // save replaces this editor with the new version once it succeeds.
  async function submit() {
    setDraftError("");
    saveLinks.reset();
    let update: ReturnType<typeof toAuctionRulesUpdate> | null = null;
    try {
      if (ruleChanges > 0)
        update = toAuctionRulesUpdate(rules, draft, houseNames);
    } catch (error) {
      if (!(error instanceof AuctionRulesDraftError)) throw error;
      setDraftError(error.message);
      return;
    }
    for (const edit of pendingLinks) {
      try {
        await saveLinks.mutateAsync({
          auctionHouseId: edit.auctionHouseId,
          payload: toHouseLinksUpdate(edit.draft),
        });
      } catch {
        return;
      }
      setLinkEdits((current) => {
        const next = { ...current };
        delete next[String(edit.auctionHouseId)];
        return next;
      });
    }
    if (update) onSave(update);
  }

  const house = scope.kind === "house" ? scope.house : null;
  const houseKey = house ? auctionRuleScopeKey(house) : "";
  const houseDraft = house
    ? (draft.houses[houseKey] ?? emptyHouseDraft())
    : undefined;
  const partnerId = house?.partnerId ?? null;
  const settings = useAuctionHouseSettings(partnerId);
  const links: HouseLinksState =
    partnerId == null
      ? { status: "unlinked" }
      : settings.error
        ? { status: "error", message: settings.error.message }
        : !settings.data
          ? { status: "loading" }
          : {
              status: "ready",
              draft:
                linkEdits[String(partnerId)]?.draft ??
                toHouseLinksDraft(settings.data),
              onChange: (next) => {
                const saved = toHouseLinksDraft(settings.data);
                setLinkEdits((current) => ({
                  ...current,
                  [String(partnerId)]: {
                    auctionHouseId: partnerId,
                    saved: current[String(partnerId)]?.saved ?? saved,
                    draft: next,
                  },
                }));
              },
            };
  const errorMessage =
    draftError || saveLinks.error?.message || saveError?.message;

  return (
    <>
      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        {/* Phones: one row of scope chips above the rules instead of a side column. */}
        <nav
          aria-label="적용 범위"
          className="scrollbar-hidden flex w-52 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border-subtle p-2 max-lg:w-auto max-lg:flex-row max-lg:gap-1.5 max-lg:overflow-x-auto max-lg:overflow-y-visible max-lg:border-r-0 max-lg:border-b"
        >
          <h2 className="px-2 pb-1 text-sm font-semibold text-muted-foreground max-lg:hidden">
            적용 범위
          </h2>
          <ScopeButton
            name="공통 규칙"
            badge="전체 적용"
            selected={scope.kind === "common"}
            onClick={() => selectScope(COMMON_SCOPE)}
          />
          <p className="px-2 pt-2 pb-0.5 text-xs font-semibold text-muted-foreground max-lg:hidden">
            경매장
          </p>
          {houses.map((candidate) => (
            <ScopeButton
              key={auctionRuleScopeKey(candidate)}
              name={candidate.name ?? ""}
              badge={candidate.autoMatching ? "자동 매칭" : "미지원"}
              muted={!candidate.autoMatching}
              selected={house === candidate}
              onClick={() => selectScope(auctionRuleScopeKey(candidate))}
            />
          ))}
          {houses.length === 0 ? (
            <p className="px-2 text-sm text-muted-foreground">
              등록된 경매장이 없습니다.
            </p>
          ) : null}
          <p className="mt-auto px-2 pt-3 text-xs text-muted-foreground max-lg:hidden">
            경매장은 거래처 관리에서 &apos;경매장&apos; 유형으로 등록한
            거래처입니다.
          </p>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-baseline gap-x-3 border-b border-border-subtle px-4 py-2.5">
            <h2 className="text-lg font-semibold">
              {house ? house.name : "공통 규칙"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {house
                ? "ⓘ에서 언제 쓰이는지와 예시를 볼 수 있습니다."
                : "자동 매칭하는 모든 경매장에 함께 적용합니다."}
            </p>
          </header>
          <RuleStageNav
            key={houseKey}
            enabled={
              houseDraft ? houseRuleStages(houseDraft) : COMMON_RULE_STAGES
            }
            note={
              house ? undefined : "점선 단계는 경매장 화면에서만 설정합니다."
            }
          />
          {/* contain: paint makes this the popovers' containing block and clips them to it. */}
          <div
            ref={setScrollArea}
            className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-3 [contain:paint]"
          >
            <RuleHelpContainer.Provider value={scrollArea}>
              {!house ? (
                <CommonRulesPanel draft={draft} onChange={setDraft} />
              ) : houseDraft ? (
                <HouseRulesPanel
                  key={houseKey}
                  houseName={house?.name ?? ""}
                  house={houseDraft}
                  links={links}
                  common={{
                    varietyAliases: draft.varietyAliases.length,
                    genusAliases: draft.genusAliases.length,
                    printedNames: draft.printedNames.length,
                    maxRounds: draft.maxRounds,
                  }}
                  onChange={(next) =>
                    setDraft((current) => ({
                      ...current,
                      houses: { ...current.houses, [houseKey]: next },
                    }))
                  }
                  onOpenCommon={() => selectScope(COMMON_SCOPE)}
                />
              ) : null}
            </RuleHelpContainer.Provider>
          </div>
        </div>
      </div>

      {/* Phones: the save bar stays at the bottom while the page scrolls. */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-4 py-2 max-lg:sticky max-lg:-bottom-3 max-lg:z-10 max-lg:gap-2 max-lg:rounded-b-md max-lg:bg-white max-lg:px-3 max-lg:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="min-w-0 text-sm text-[#5c6a60] max-lg:text-xs">
          {errorMessage ? (
            <p role="alert" className="font-semibold text-[#9b341e]">
              {errorMessage}
            </p>
          ) : null}
          <p>
            {changes > 0 ? (
              <b className="text-foreground">저장 안 한 변경 {changes}건 · </b>
            ) : null}
            현재 버전 {rules.version} · 저장한 규칙은 다음 미확정 결과 계산부터,
            팩스 발신 번호는 다음 수집부터 적용됩니다.
          </p>
        </div>
        <div className="flex gap-2 max-lg:w-full max-lg:[&>button]:h-11 max-lg:[&>button]:flex-1">
          {conflict ? (
            <Button
              type="button"
              variant="outline"
              className="h-9"
              disabled={refreshing}
              onClick={onReload}
            >
              최신 규칙 불러오기
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="h-9"
            disabled={busy || changes === 0}
            onClick={revert}
          >
            되돌리기
          </Button>
          <Button
            type="button"
            className="h-9"
            disabled={busy || changes === 0}
            onClick={() => void submit()}
          >
            {busy ? "저장 중" : "저장"}
          </Button>
        </div>
      </footer>
    </>
  );
}

function ScopeButton({
  name,
  badge,
  selected,
  muted = false,
  onClick,
}: {
  name: string;
  badge: string;
  selected: boolean;
  muted?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={selected ? "page" : undefined}
      className={cn(
        "flex min-h-9 items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left max-lg:min-h-10 max-lg:shrink-0 max-lg:border max-lg:border-border-subtle",
        selected ? "bg-secondary text-[#246b38]" : "hover:bg-neutral-soft",
      )}
      onClick={onClick}
    >
      <span className="min-w-0 truncate text-sm font-semibold">{name}</span>
      <span
        className={cn(
          "shrink-0 text-xs",
          muted ? "text-muted-foreground" : "text-[#246b38]",
        )}
      >
        {badge}
      </span>
    </button>
  );
}
