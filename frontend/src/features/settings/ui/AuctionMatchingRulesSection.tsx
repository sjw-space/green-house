"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/shared/api/error";
import { cn } from "@/shared/lib/cn";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { Button } from "@/shared/ui/primitives/button";
import {
  AuctionRulesDraftError,
  auctionRuleScopeKey,
  COMMON_SCOPE,
  countDraftChanges,
  resolveAuctionRuleScope,
  toAuctionRulesDraft,
  toAuctionRulesUpdate,
  type AuctionRules,
} from "../lib/auctionRulesDraft";
import { useAuctionMatchingRules } from "../model/useAuctionMatchingRules";
import {
  CommonRulesPanel,
  MarketRulesPanel,
  UnsupportedHouseNote,
} from "./auction-rules/AuctionRulePanels";
import { AuctionHouseLinksPanel } from "./auction-rules/AuctionHouseLinksPanel";

const RULES_CHANGED = "AUCTION_MATCHING_RULES_CHANGED";

export function AuctionMatchingRulesSection() {
  const { rules, save } = useAuctionMatchingRules();
  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-md border border-[#d7ddd4] bg-white shadow-sm">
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
  const changes = countDraftChanges(rules, draft);
  const conflict =
    saveError instanceof ApiError && saveError.code === RULES_CHANGED;
  const marketNames = Object.fromEntries(
    houses
      .filter((house) => house.market)
      .map((house) => [house.market ?? "", house.name ?? ""]),
  );

  function selectScope(value: string) {
    writeSearchParams((params) => {
      if (value === COMMON_SCOPE) params.delete("scope");
      else params.set("scope", value);
    });
  }

  function submit() {
    try {
      setDraftError("");
      onSave(toAuctionRulesUpdate(rules, draft, marketNames));
    } catch (error) {
      if (!(error instanceof AuctionRulesDraftError)) throw error;
      setDraftError(error.message);
    }
  }

  const house = scope.kind === "house" ? scope.house : null;
  const market = house?.market ? draft.markets[house.market] : undefined;
  const errorMessage = draftError || saveError?.message;

  return (
    <>
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="적용 범위"
          className="flex w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r border-border-subtle p-3"
        >
          <h2 className="px-2 pb-1 text-sm font-semibold text-muted-foreground">
            적용 범위
          </h2>
          <ScopeButton
            name="공통 규칙"
            badge="모든 경매장"
            selected={scope.kind === "common"}
            onClick={() => selectScope(COMMON_SCOPE)}
          />
          <p className="px-2 pt-3 pb-1 text-xs font-semibold text-muted-foreground">
            경매장
          </p>
          {houses.map((candidate) => (
            <ScopeButton
              key={auctionRuleScopeKey(candidate)}
              name={candidate.name ?? ""}
              badge={
                candidate.autoMatching ? "자동 매칭 사용" : "자동 매칭 미지원"
              }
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
          <p className="mt-auto px-2 pt-4 text-xs text-muted-foreground">
            경매장은 거래처 관리에서 &apos;경매장&apos; 유형으로 등록한
            거래처입니다.
          </p>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-b border-border-subtle px-5 py-4">
            <h2 className="text-xl font-semibold">
              {house ? house.name : "공통 규칙"}
            </h2>
            <p className="mt-1 text-sm text-[#5c6a60]">
              {house
                ? house.autoMatching
                  ? "이 경매장 결과지를 읽는 방법과 메모 별칭입니다."
                  : "자동 매칭을 지원하지 않는 경매장입니다."
                : "모든 경매장의 결과에 함께 적용합니다."}
            </p>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {house?.partnerId != null ? (
              <div className="mb-5">
                <AuctionHouseLinksPanel auctionHouseId={house.partnerId} />
              </div>
            ) : null}
            {!house ? (
              <CommonRulesPanel draft={draft} onChange={setDraft} />
            ) : house.market && market ? (
              <MarketRulesPanel
                key={auctionRuleScopeKey(house)}
                houseName={house.name ?? ""}
                market={market}
                onChange={(next) =>
                  setDraft((current) => ({
                    ...current,
                    markets: { ...current.markets, [house.market ?? ""]: next },
                  }))
                }
              />
            ) : (
              <UnsupportedHouseNote />
            )}
          </div>
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-5 py-3">
        <div className="min-w-0 text-sm text-[#5c6a60]">
          {errorMessage ? (
            <p role="alert" className="font-semibold text-[#9b341e]">
              {errorMessage}
            </p>
          ) : null}
          <p>
            {changes > 0 ? (
              <b className="text-foreground">저장 안 한 변경 {changes}건 · </b>
            ) : null}
            현재 버전 {rules.version} · 저장한 규칙은 다음 미확정 결과 계산부터
            적용됩니다.
          </p>
        </div>
        <div className="flex gap-2">
          {conflict ? (
            <Button
              type="button"
              variant="outline"
              className="h-10"
              disabled={refreshing}
              onClick={onReload}
            >
              최신 규칙 불러오기
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="h-10"
            disabled={saving || changes === 0}
            onClick={() => {
              setDraftError("");
              setDraft(toAuctionRulesDraft(rules));
            }}
          >
            되돌리기
          </Button>
          <Button
            type="button"
            className="h-10"
            disabled={saving || changes === 0}
            onClick={submit}
          >
            {saving ? "저장 중" : "규칙 저장"}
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
        "flex min-h-12 flex-col items-start justify-center rounded-md px-3 py-2 text-left",
        selected ? "bg-secondary text-[#246b38]" : "hover:bg-neutral-soft",
      )}
      onClick={onClick}
    >
      <span className="font-semibold">{name}</span>
      <span
        className={cn(
          "text-xs",
          muted ? "text-muted-foreground" : "text-[#246b38]",
        )}
      >
        {badge}
      </span>
    </button>
  );
}
