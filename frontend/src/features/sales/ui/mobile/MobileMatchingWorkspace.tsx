import { useRef, useState, type RefObject } from "react";
import {
  ArrowRight,
  ChevronRight,
  CircleAlert,
  Info,
  Search,
} from "lucide-react";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { PhoneRow } from "@/shared/ui/PhoneRow";
import { Button } from "@/shared/ui/primitives/button";
import { StatusBadge, type StatusBadgeTone } from "@/shared/ui/StatusBadge";
import { cn } from "@/shared/lib/cn";
import { useBackLayer } from "@/shared/lib/useBackLayer";
import { auctionStageLabel, auctionStageTone } from "../../lib/auctionDisplay";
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

const candidateTone: Record<LotCandidateLabel, StatusBadgeTone> = {
  후보: "gray",
  추천: "blue",
};

const stageText: Record<StatusBadgeTone, string> = {
  blue: "text-info",
  orange: "text-warning",
  red: "text-destructive",
  green: "text-muted-foreground",
  gray: "text-muted-foreground",
};

/** A line of either list. Edge to edge, chosen or not: only its colour changes. */
function lineClass({
  selected,
  highlighted,
}: {
  selected: boolean;
  highlighted: boolean;
}) {
  return cn(
    "flex min-h-16.5 w-full gap-2.5 border-b border-border-subtle px-3 py-2.5 text-left focus-visible:-outline-offset-2",
    selected ? "bg-accent" : highlighted ? "bg-panel" : "bg-white",
  );
}

const resultStateText: Record<keyof typeof resultStateLabels, string> = {
  UNLINKED: "text-info",
  REVIEW_REQUIRED: "text-warning",
  FAILED: "text-muted-foreground",
  LINKED: "text-muted-foreground",
  CORRECTION_REQUIRED: "text-destructive",
};

const choiceClass = "mt-0.5 size-5.5 shrink-0";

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
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <nav
        aria-label="매칭 단계"
        className="shrink-0 border-b border-border px-3 py-2.5"
      >
        <div className="grid grid-cols-2 *:not-first:-ml-px">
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
        </div>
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
        "flex min-h-13 min-w-0 flex-col justify-center border border-input px-3 py-1 text-left leading-5 first:rounded-l-sm last:rounded-r-sm focus-visible:z-1",
        current
          ? "bg-accent text-foreground"
          : "bg-white text-foreground-subtle",
      )}
    >
      <span className={cn("text-sm", current && "font-semibold")}>{label}</span>
      <span
        className={cn("truncate text-[0.9375rem]", current && "font-semibold")}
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
    <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2.5">
      <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-sm border border-input bg-white px-3 focus-within:border-primary">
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
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      </label>
      <label className="flex h-11 shrink-0 items-center gap-2 pl-1 text-[0.9375rem]">
        <input
          type="checkbox"
          checked={filter}
          onChange={(event) => onFilter(event.target.checked)}
          className="size-5.5 accent-primary"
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
    <span className="min-w-0 truncate">
      {title}
      {detail && (
        <span className="ml-2 text-sm font-normal text-muted-foreground">
          {detail}
        </span>
      )}
    </span>
  );
  return (
    <>
      {/* The heading sticks, so the scroll position is measured at this mark instead. */}
      <div
        data-match-anchor={`group-${anchor}`}
        aria-hidden="true"
        className="-mb-px h-px"
      />
      <div className="sticky top-0 z-10 flex h-10.5 items-stretch justify-between gap-2 border-b border-border bg-panel pr-3">
        <h3 className="flex min-w-0 text-[0.9375rem] font-semibold">
          {onOpenPhoto ? (
            <button
              type="button"
              className="flex min-w-0 items-center gap-1.5 pr-3 pl-3 focus-visible:-outline-offset-2"
              onClick={(event) => onOpenPhoto(event.currentTarget)}
            >
              {name}
              <span className="sr-only">사진 보기</span>
              <ChevronRight
                size={18}
                aria-hidden="true"
                className="shrink-0 text-foreground-subtle"
              />
            </button>
          ) : (
            <span className="flex min-w-0 items-center pl-3">{name}</span>
          )}
        </h3>
        <span className="shrink-0 self-center text-sm text-muted-foreground tabular-nums">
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
        placeholder="번호, 전표, 품종"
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
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {shown.length === 0 && !shipmentWindow.navigation.pending && (
          <p className="px-3 py-8 text-center text-[0.9375rem] text-muted-foreground">
            표시할 출하 품목이 없습니다.
          </p>
        )}
        {shown.map((group) => {
          const groupId = group.shipmentId ?? 0;
          const key = shipmentKey(group.shipmentDate ?? "", groupId);
          return (
            <div key={key} data-match-group-key={key}>
              <GroupHeading
                anchor={String(groupId)}
                title={
                  group.slipId == null
                    ? `출하 #${groupId}`
                    : `전표 #${group.slipId}`
                }
                detail={formatShortDate(group.shipmentDate)}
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
                      lineClass({
                        selected,
                        highlighted: highlightedLots.has(id),
                      }),
                      "disabled:opacity-60",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        choiceClass,
                        "rounded-full border bg-white",
                        selected ? "border-7 border-primary" : "border-input",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <PhoneRow
                        title={`#${id} ${lot.variety || "품종 미확인"}`}
                        note={[lot.genus, lot.grade]
                          .filter(Boolean)
                          .join(" · ")}
                        muted={!selected && !lot.waiting}
                        status={
                          <>
                            {candidate && (
                              <StatusBadge tone={candidateTone[candidate]}>
                                {candidate}
                              </StatusBadge>
                            )}
                            <span
                              className={
                                stageText[auctionStageTone(lot.stage ?? "")]
                              }
                            >
                              {auctionStageLabel(lot.stage ?? "")}
                            </span>
                          </>
                        }
                        sub={`출하 ${formatAmount(lot.shipped)} · 판매 ${formatAmount(lot.sold)}`}
                        value={`대기 ${formatAmount(lot.waiting)}`}
                      />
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
        placeholder="번호, 품종, 메모"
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
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {shown.length === 0 && !resultWindow.navigation.pending && (
          <p className="px-3 py-8 text-center text-[0.9375rem] text-muted-foreground">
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
            <div key={key} data-match-group-key={key}>
              <GroupHeading
                anchor={key}
                title={`경매 ${formatShortDate(date)}`}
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
                const state = row.state ?? "REVIEW_REQUIRED";
                return (
                  <label
                    key={id}
                    data-match-anchor={`row-${id}`}
                    className={cn(
                      lineClass({
                        selected: checked,
                        highlighted: highlightedResults.has(id),
                      }),
                      enabled && "cursor-pointer",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!enabled}
                      onChange={() => session.toggleResult(row, date, key)}
                      className={cn(choiceClass, "accent-primary")}
                    />
                    <span className="min-w-0 flex-1">
                      <PhoneRow
                        title={`${row.auctionNumber} ${row.variety || row.item || "미확인"}`}
                        note={[
                          row.grade || "–",
                          row.variety ? row.item : undefined,
                          row.memo,
                        ]
                          .filter((text) => text?.trim())
                          .join(" · ")}
                        muted={!enabled && !checked}
                        status={
                          <>
                            {connected.length ? (
                              <>
                                <span className="sr-only">연결</span>
                                {connected
                                  .map((edge) => `#${edge.lotId}`)
                                  .join(", ")}
                              </>
                            ) : (
                              <span className={resultStateText[state]}>
                                {resultStateLabels[state]}
                              </span>
                            )}
                            {state === "CORRECTION_REQUIRED" &&
                              connected.length > 0 && (
                                <span className="text-destructive">
                                  정정 필요
                                </span>
                              )}
                          </>
                        }
                        sub={`${formatAmount(row.quantity)}분 × ${formatAmount(row.unitPrice)}원`}
                      />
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
  return (
    <footer
      aria-label="연결할 항목"
      className="shrink-0 border-t border-border bg-white px-3 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] text-sm"
    >
      {step === "lot" ? (
        <section
          aria-label="연결할 출하 품목"
          className="flex flex-wrap items-baseline justify-between gap-x-3"
        >
          {lot ? (
            <>
              <p className="min-w-0">
                <strong className="font-semibold">
                  #{lot.lotId}
                  {lot.variety ? ` ${lot.variety}` : ""}
                  {lot.grade ? ` · ${lot.grade}` : ""}
                </strong>{" "}
                <span className="text-muted-foreground tabular-nums">
                  {auctionHistorySummary(
                    session.lotDetail.data,
                    session.lotDetail.isError,
                  )}
                </span>
              </p>
              <p className="ml-auto shrink-0 font-semibold tabular-nums">
                대기 {formatAmount(lot.waiting)}분
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">출하 품목을 선택하세요</p>
          )}
        </section>
      ) : (
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums">
          <section aria-label="연결할 출하 품목" className="shrink-0">
            {lot ? (
              <>
                #{lot.lotId}{" "}
                <strong className="font-semibold">
                  대기 {formatAmount(lot.waiting)}분
                </strong>
              </>
            ) : (
              <span className="text-muted-foreground">출하 품목 선택 없음</span>
            )}
          </section>
          <ArrowRight
            size={16}
            aria-hidden="true"
            className="shrink-0 self-center text-muted-foreground"
          />
          <section aria-label="연결할 경매 결과" className="shrink-0">
            {count ? (
              <>
                결과 {formatAmount(count)}건{" "}
                <strong className="font-semibold">
                  {formatAmount(session.quantity)}분
                </strong>{" "}
                · {formatAmount(session.amount)}원
              </>
            ) : (
              <span className="text-muted-foreground">경매 결과 선택 없음</span>
            )}
          </section>
        </div>
      )}
      {step === "result" && comparison && (
        <p className={cn("mt-1 font-semibold", comparison.color)}>
          {comparison.label}
        </p>
      )}
      {message && (
        <p
          role={session.error ? "alert" : "status"}
          className={cn(
            "-mx-3 mt-2 flex items-start gap-1.5 px-3 py-2",
            session.error
              ? "bg-warning-soft text-warning"
              : "bg-accent text-foreground",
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
          className="mt-2 h-12 w-full text-base"
          onClick={onNext}
        >
          경매 결과 고르기
          <ChevronRight size={18} aria-hidden="true" />
        </Button>
      ) : (
        <Button
          type="button"
          size="lg"
          className="mt-2 h-12 w-full text-base"
          disabled={session.pending || session.directBusy || !session.valid}
          onClick={session.confirmSelection}
        >
          {session.pending ? "연결 중…" : "연결 확정"}
        </Button>
      )}
    </footer>
  );
}
