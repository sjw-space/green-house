import { useRef, useState, type RefObject } from "react";
import { ChevronRight, CircleAlert, Info, Search } from "lucide-react";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { Button } from "@/shared/ui/primitives/button";
import { cn } from "@/shared/lib/cn";
import { useBackLayer } from "@/shared/lib/useBackLayer";
import { auctionStageLabel } from "../../lib/auctionDisplay";
import { sheetRowsLabel, sheetsOf } from "../../lib/auctionSheet";
import type { AuctionPaper } from "../auction/AuctionPaperPanel";
import { resultStateLabels } from "../auction/auction-matching/AuctionResultPane";
import { BatchControls } from "../auction/auction-matching/BatchControls";
import {
  auctionHistorySummary,
  compareWithWaiting,
} from "../auction/auction-matching/MatchingActionBar";
import {
  resultKey,
  shipmentKey,
  type FocusedItem,
} from "../auction/auction-matching/auctionMatchingQueries";
import {
  formatAmount,
  searchKey,
  type LotCandidateLabel,
} from "../auction/auction-matching/matchingPaneStyles";
import { useMatchingSession } from "../auction/auction-matching/useMatchingSession";
import { MobileAuctionPaper } from "./MobileAuctionPaper";

type Step = "lot" | "result";
type Session = Omit<
  ReturnType<typeof useMatchingSession>,
  "lotViewport" | "resultViewport"
>;

type OpenedPaper = {
  paper: AuctionPaper;
  title: string;
  detail: string;
  rows?: string;
};
type OpenPaper = (paper: OpenedPaper, button: HTMLButtonElement) => void;

const candidateTag: Record<LotCandidateLabel, string> = {
  후보: "bg-info-soft text-info",
  추천: "bg-violet-50 text-violet-800",
};

const listCard =
  "block w-full rounded-md border bg-white px-3.5 py-3 text-left disabled:opacity-60";

/**
 * Phone version of the matching workspace: one list at a time, lot first, then results,
 * with the same selection and confirmation as the desktop panes (`useMatchingSession`).
 */
export function MobileMatchingWorkspace({
  marketId,
  initialDate,
  initialGroup,
  initialFocus,
  preferredShipment,
  maxSelections,
  onSavingChange,
}: {
  marketId: number;
  initialDate: string;
  initialGroup: string;
  initialFocus?: FocusedItem;
  preferredShipment?: { id: number; key: string };
  maxSelections: number;
  onSavingChange: (saving: boolean) => void;
}) {
  const [step, setStep] = useState<Step>("lot");
  const { lotViewport, resultViewport, ...session } = useMatchingSession({
    marketId,
    initialDate,
    initialGroup,
    initialFocus,
    preferredShipment,
    maxSelections,
    onSavingChange,
    onConfirmed: () => setStep("lot"),
  });
  useBackLayer(step === "result", () => setStep("lot"));
  const [opened, setOpened] = useState<OpenedPaper | null>(null);
  const paperButton = useRef<HTMLButtonElement>(null);
  const openPaper: OpenPaper = (paper, button) => {
    paperButton.current = button;
    setOpened(paper);
  };
  const lot = session.currentLot;
  const count = session.picked.size;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <nav
        aria-label="매칭 단계"
        className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-border bg-white px-3 py-2.5"
      >
        <StepButton
          label="1 출하 품목"
          value={
            lot
              ? `#${lot.lotId}${lot.variety ? ` ${lot.variety}` : ""}`
              : "선택 없음"
          }
          current={step === "lot"}
          onClick={() => setStep("lot")}
        />
        <StepButton
          label="2 경매 결과"
          value={count ? `${formatAmount(count)}건 선택` : "선택 없음"}
          current={step === "result"}
          onClick={() => setStep("result")}
        />
      </nav>
      {/* Both lists stay laid out (only invisible) so scroll position, filters and the
          batch window's scroll-to-row keep working while the other step is shown. */}
      <div className="relative min-h-0 flex-1">
        <LotStep
          hidden={step !== "lot"}
          session={session}
          viewport={lotViewport}
          onOpenPaper={openPaper}
        />
        <ResultStep
          hidden={step !== "result"}
          session={session}
          viewport={resultViewport}
          onOpenPaper={openPaper}
        />
      </div>
      <MatchingFooter
        step={step}
        session={session}
        onNext={() => setStep("result")}
      />
      {opened && (
        <MobileAuctionPaper
          {...opened}
          onClose={() => setOpened(null)}
          onRestoreFocus={() => paperButton.current?.focus()}
        />
      )}
    </div>
  );
}

function StepButton({
  label,
  value,
  current,
  onClick,
}: {
  label: string;
  value: string;
  current: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? "step" : undefined}
      onClick={onClick}
      className={cn(
        "flex h-13 min-w-0 flex-col justify-center rounded-md px-3 text-left focus-visible:outline-2 focus-visible:outline-primary",
        current
          ? "bg-success-soft text-primary-strong"
          : "bg-muted text-foreground-subtle",
      )}
    >
      <span className="text-xs font-semibold">{label}</span>
      <span
        className={cn(
          "truncate text-sm",
          current ? "font-bold" : "font-medium",
        )}
      >
        {value}
      </span>
    </button>
  );
}

function ListToolbar({
  label,
  placeholder,
  search,
  onSearch,
  filterLabel,
  filter,
  onFilter,
}: {
  label: string;
  placeholder: string;
  search: string;
  onSearch: (value: string) => void;
  filterLabel: string;
  filter: boolean;
  onFilter: (value: boolean) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2 px-3 pt-2.5 pb-1">
      <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-input bg-white px-3 focus-within:border-primary">
        <Search
          size={18}
          aria-hidden="true"
          className="shrink-0 text-muted-foreground"
        />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          aria-label={label}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </label>
      <label className="flex h-11 shrink-0 items-center gap-1.5 px-1 text-sm">
        <input
          type="checkbox"
          checked={filter}
          onChange={(event) => onFilter(event.target.checked)}
          className="size-5 accent-primary"
        />
        {filterLabel}
      </label>
    </div>
  );
}

/**
 * The heading of a slip or an auction date. With a photo, its name opens it, so it stays in
 * view while the list below it scrolls.
 */
function GroupHeading({
  anchor,
  title,
  detail,
  count,
  onOpenPhoto,
}: {
  anchor: string;
  title: string;
  detail?: string;
  count: string;
  onOpenPhoto?: (button: HTMLButtonElement) => void;
}) {
  const name = (
    <>
      {title}
      {detail && (
        <span className="font-medium text-muted-foreground"> · {detail}</span>
      )}
    </>
  );
  return (
    <>
      {/* The heading sticks, so the scroll position is measured at this mark instead. */}
      <div
        data-match-anchor={`group-${anchor}`}
        aria-hidden="true"
        className="-mb-[9px] h-px shrink-0"
      />
      <div className="sticky -top-1.5 z-10 -mx-1 flex min-h-10 items-center justify-between gap-2 bg-background px-1.5">
        <h3 className="min-w-0 text-sm font-bold">
          {onOpenPhoto ? (
            <button
              type="button"
              className="flex h-10 max-w-full items-center gap-1 rounded-md focus-visible:outline-2 focus-visible:outline-primary"
              onClick={(event) => onOpenPhoto(event.currentTarget)}
            >
              <span className="min-w-0 truncate underline decoration-border underline-offset-4">
                {name}
              </span>
              <span className="sr-only">사진 보기</span>
              <ChevronRight
                size={16}
                aria-hidden="true"
                className="shrink-0 text-muted-foreground"
              />
            </button>
          ) : (
            <span className="block truncate">{name}</span>
          )}
        </h3>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {count}
        </span>
      </div>
    </>
  );
}

function LotStep({
  hidden,
  session,
  viewport,
  onOpenPaper,
}: {
  hidden: boolean;
  session: Session;
  viewport: RefObject<HTMLDivElement | null>;
  onOpenPaper: OpenPaper;
}) {
  const [search, setSearch] = useState("");
  const [waitingOnly, setWaitingOnly] = useState(false);
  const { lotId, candidates, highlightedLots, shipmentWindow } = session;
  const busy = session.pending || session.directBusy;
  const query = searchKey(search);
  const shown = session.shipmentGroups.flatMap((group) => {
    const lots = (group.lots ?? []).filter(
      (lot) =>
        lot.lotId === lotId ||
        ((!waitingOnly || (lot.waiting ?? 0) > 0) &&
          searchKey(
            `${group.slipId ?? group.shipmentId} ${lot.lotId} ${lot.variety} ${lot.genus} ${lot.grade ?? ""}`,
          ).includes(query)),
    );
    return lots.length
      ? [{ ...group, total: group.lots?.length ?? 0, lots }]
      : [];
  });

  return (
    <section
      aria-label="출하 품목 목록"
      inert={hidden}
      className={cn("absolute inset-0 flex flex-col", hidden && "invisible")}
    >
      <ListToolbar
        label="출하 품목 검색"
        placeholder="품목 번호, 전표, 품종"
        search={search}
        onSearch={setSearch}
        filterLabel="대기만"
        filter={waitingOnly}
        onFilter={setWaitingOnly}
      />
      <div
        ref={viewport}
        {...shipmentWindow.navigation.edgeEvents}
        onScroll={shipmentWindow.onScroll}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-3 pt-1.5 pb-3"
      >
        {shown.length === 0 && !shipmentWindow.navigation.pending && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            표시할 출하 품목이 없습니다.
          </p>
        )}
        {shown.map((group) => {
          const groupId = group.shipmentId ?? 0;
          const key = shipmentKey(group.shipmentDate ?? "", groupId);
          return (
            <div
              key={key}
              data-match-group-key={key}
              className="flex flex-col gap-2"
            >
              <GroupHeading
                anchor={String(groupId)}
                title={
                  group.slipId == null
                    ? `출하 #${groupId}`
                    : `전표 #${group.slipId}`
                }
                detail={group.shipmentDate}
                count={`${group.processedCount ?? 0}/${group.total} 처리`}
                onOpenPhoto={
                  group.slipId == null
                    ? undefined
                    : (button) =>
                        onOpenPaper(
                          {
                            paper: { kind: "slip", slipId: group.slipId! },
                            title: `전표 #${group.slipId}`,
                            detail: formatShortDate(group.shipmentDate),
                          },
                          button,
                        )
                }
              />
              {group.lots.map((lot) => {
                const id = lot.lotId;
                if (id == null) return null;
                const selected = id === lotId;
                const candidate = candidates.get(id);
                return (
                  <button
                    key={id}
                    type="button"
                    data-match-anchor={`row-${id}`}
                    aria-pressed={selected}
                    disabled={busy}
                    onClick={() => session.selectLot(id, key)}
                    className={cn(
                      listCard,
                      selected
                        ? "border-2 border-primary bg-success-soft"
                        : highlightedLots.has(id)
                          ? "border-primary/40 bg-success-soft"
                          : "border-border",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-bold text-primary-strong tabular-nums">
                        #{id}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-base font-bold">
                        {lot.variety || "품종 미확인"}{" "}
                        <span className="text-xs font-medium text-muted-foreground">
                          {[lot.genus, lot.grade].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {candidate && (
                        <span
                          className={cn(
                            "shrink-0 rounded px-2 py-1 text-[11px] font-bold",
                            candidateTag[candidate],
                          )}
                        >
                          {candidate}
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 flex items-baseline justify-between gap-2 text-sm text-foreground-subtle tabular-nums">
                      <span>
                        출하 {formatAmount(lot.shipped)} · 판매{" "}
                        {formatAmount(lot.sold)} ·{" "}
                        <strong className="text-foreground">
                          대기 {formatAmount(lot.waiting)}
                        </strong>
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {auctionStageLabel(lot.stage ?? "")}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
        <BatchControls navigation={shipmentWindow.navigation} />
      </div>
    </section>
  );
}

function ResultStep({
  hidden,
  session,
  viewport,
  onOpenPaper,
}: {
  hidden: boolean;
  session: Session;
  viewport: RefObject<HTMLDivElement | null>;
  onOpenPaper: OpenPaper;
}) {
  const [search, setSearch] = useState("");
  const [unlinkedOnly, setUnlinkedOnly] = useState(false);
  const { links, picked, highlightedResults, resultWindow } = session;
  const query = searchKey(search);
  const shown = session.auctionGroups.flatMap((group) => {
    const results = (group.results ?? []).filter((row) => {
      if (row.resultId != null && picked.has(row.resultId)) return true;
      const linked = links.get(row.resultId ?? 0) ?? [];
      return (
        (!unlinkedOnly || linked.length === 0) &&
        searchKey(
          `${row.auctionNumber} ${row.item} ${row.variety ?? ""} ${row.grade ?? ""} ${row.memo ?? ""} ${linked.map((edge) => edge.lotId).join(" ")}`,
        ).includes(query)
      );
    });
    return results.length
      ? [{ ...group, total: group.results?.length ?? 0, results }]
      : [];
  });

  return (
    <section
      aria-label="경매 결과 목록"
      inert={hidden}
      className={cn("absolute inset-0 flex flex-col", hidden && "invisible")}
    >
      <ListToolbar
        label="경매 결과 검색"
        placeholder="경매번호, 품목, 메모"
        search={search}
        onSearch={setSearch}
        filterLabel="미연결만"
        filter={unlinkedOnly}
        onFilter={setUnlinkedOnly}
      />
      <div
        ref={viewport}
        {...resultWindow.navigation.edgeEvents}
        onScroll={resultWindow.onScroll}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-3 pt-1.5 pb-3"
      >
        {shown.length === 0 && !resultWindow.navigation.pending && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            표시할 경매 결과가 없습니다.
          </p>
        )}
        {shown.map((group) => {
          const date = group.auctionDate ?? "";
          const key = resultKey(date);
          const checked = group.results.filter(
            ({ resultId }) => resultId != null && picked.has(resultId),
          );
          // Opens where the checked rows are.
          const sheets = sheetsOf([...checked, ...group.results]);
          return (
            <div
              key={key}
              data-match-group-key={key}
              className="flex flex-col gap-2"
            >
              <GroupHeading
                anchor={key}
                title={date}
                count={`${group.linkedCount ?? 0}/${group.total} 연결`}
                onOpenPhoto={
                  sheets.length === 0
                    ? undefined
                    : (button) =>
                        onOpenPaper(
                          {
                            paper: { kind: "sheet", sheets },
                            title: "결과지",
                            detail: formatShortDate(date),
                            rows:
                              sheetRowsLabel(
                                checked.map(({ sheet }) => sheet),
                              ) || undefined,
                          },
                          button,
                        )
                }
              />
              {group.results.map((row) => {
                const id = row.resultId;
                if (id == null) return null;
                const checked = picked.has(id);
                const enabled = session.canSelect(row);
                const connected = links.get(id) ?? [];
                return (
                  <label
                    key={id}
                    data-match-anchor={`row-${id}`}
                    className={cn(
                      "flex items-start gap-3 rounded-md border bg-white px-3.5 py-3",
                      enabled ? "cursor-pointer" : "opacity-60",
                      checked
                        ? "border-2 border-primary bg-success-soft"
                        : highlightedResults.has(id)
                          ? "border-primary/40 bg-success-soft"
                          : "border-border",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!enabled}
                      onChange={() => session.toggleResult(row, date, key)}
                      className="mt-0.5 size-[22px] shrink-0 accent-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-bold tabular-nums">
                          {row.auctionNumber}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {row.variety || row.item || "미확인"}{" "}
                          <span className="text-xs font-medium text-muted-foreground">
                            {[row.variety ? row.item : undefined, row.memo]
                              .filter((text) => text?.trim())
                              .join(" · ")}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-foreground-subtle">
                          {row.grade || "–"}
                        </span>
                      </span>
                      <span className="mt-1.5 flex items-baseline justify-between gap-2 text-sm text-foreground-subtle tabular-nums">
                        <span>
                          {formatAmount(row.quantity)}분 ×{" "}
                          {formatAmount(row.unitPrice)}원
                        </span>
                        <span
                          className={cn(
                            "shrink-0 font-semibold",
                            connected.length
                              ? "text-primary-strong"
                              : "text-muted-foreground",
                          )}
                        >
                          {connected.length
                            ? `연결 ${connected.map((edge) => `#${edge.lotId}`).join(", ")}`
                            : resultStateLabels[row.state ?? "REVIEW_REQUIRED"]}
                          {row.state === "CORRECTION_REQUIRED" &&
                            connected.length > 0 && (
                              <span className="ml-1 text-destructive">
                                정정 필요
                              </span>
                            )}
                        </span>
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          );
        })}
        <BatchControls navigation={resultWindow.navigation} />
      </div>
    </section>
  );
}

function MatchingFooter({
  step,
  session,
  onNext,
}: {
  step: Step;
  session: Session;
  onNext: () => void;
}) {
  const lot = session.currentLot;
  const count = session.picked.size;
  const comparison = compareWithWaiting(lot?.waiting, count, session.quantity);
  const message = session.error ?? session.notice;
  const MessageIcon = session.error ? CircleAlert : Info;
  const lotSummary = lot
    ? `#${lot.lotId}${lot.variety ? ` ${lot.variety}` : ""} · 대기 ${formatAmount(lot.waiting)}분`
    : undefined;

  return (
    <footer
      aria-label="연결할 항목"
      className="shrink-0 border-t border-border bg-white px-3.5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(31,42,36,0.06)]"
    >
      {step === "lot" ? (
        <section aria-label="연결할 출하 품목">
          <h3 className="text-xs text-muted-foreground">연결할 출하 품목</h3>
          {lot ? (
            <>
              <p className="mt-0.5 text-sm font-bold">{lotSummary}</p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                {auctionHistorySummary(
                  session.lotDetail.data,
                  session.lotDetail.isError,
                )}
              </p>
            </>
          ) : (
            <p className="mt-0.5 text-sm text-muted-foreground">
              출하 품목을 선택하세요
            </p>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <section aria-label="연결할 출하 품목" className="min-w-0">
            <h3 className="text-xs text-muted-foreground">출하 품목</h3>
            <p className="truncate text-sm font-bold tabular-nums">
              {lot
                ? `#${lot.lotId} · 대기 ${formatAmount(lot.waiting)}분`
                : "선택 없음"}
            </p>
          </section>
          <section aria-label="연결할 경매 결과" className="min-w-0">
            <h3 className="text-xs text-muted-foreground">
              경매 결과 {formatAmount(count)}건
            </h3>
            <p className="truncate text-sm font-bold tabular-nums">
              {count
                ? `${formatAmount(session.quantity)}분 · ${formatAmount(session.amount)}원`
                : "선택 없음"}
            </p>
          </section>
        </div>
      )}
      {step === "result" && comparison && (
        <p className={cn("mt-1.5 text-sm font-semibold", comparison.color)}>
          {comparison.label}
        </p>
      )}
      {message && (
        <p
          role={session.error ? "alert" : "status"}
          className={cn(
            "mt-2 flex items-start gap-1.5 rounded-md border px-2 py-1.5 text-sm",
            session.error
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-950",
          )}
        >
          <MessageIcon
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span className="min-w-0">{message}</span>
        </p>
      )}
      {step === "lot" ? (
        <Button
          type="button"
          size="lg"
          className="mt-2.5 h-12 w-full text-base"
          onClick={onNext}
        >
          경매 결과 고르기
          <ChevronRight size={18} aria-hidden="true" />
        </Button>
      ) : (
        <Button
          type="button"
          size="lg"
          className="mt-2.5 h-12 w-full text-base"
          disabled={session.pending || session.directBusy || !session.valid}
          onClick={session.confirmSelection}
        >
          {session.pending ? "연결 중…" : "연결 확정"}
        </Button>
      )}
    </footer>
  );
}
