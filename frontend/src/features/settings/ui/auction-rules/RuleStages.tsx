"use client";

import { Info } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui/primitives/popover";

export type RuleStageId = "collect" | "read" | "find" | "split" | "rounds";

/** The order collected results are processed in; settings are grouped by it. */
export const RULE_STAGES: {
  id: RuleStageId;
  number: number;
  title: string;
  summary: string;
  when: string;
}[] = [
  {
    id: "collect",
    number: 1,
    title: "팩스 받기",
    summary: "어느 경매장 결과인지",
    when: "경매 결과 팩스가 들어올 때",
  },
  {
    id: "read",
    number: 2,
    title: "결과지 읽기",
    summary: "품종·규격 알아내기",
    when: "결과지 한 줄의 품종과 규격을 알아낼 때",
  },
  {
    id: "find",
    number: 3,
    title: "출하 찾기",
    summary: "어느 출하에서 왔는지",
    when: "그 줄이 우리가 보낸 어느 출하인지 후보를 고를 때",
  },
  {
    id: "split",
    number: 4,
    title: "하나로 정하기",
    summary: "후보가 여럿일 때",
    when: "후보가 여럿이라 하나로 정해야 할 때",
  },
  {
    id: "rounds",
    number: 5,
    title: "남은 수량",
    summary: "안 팔린 수량 추정",
    when: "경매일이 지나도 결과가 없는 수량을 볼 때",
  },
];

const stageAnchor = (id: RuleStageId) => `auction-rule-stage-${id}`;

function showStage(id: RuleStageId) {
  document.getElementById(stageAnchor(id))?.scrollIntoView({ block: "start" });
}

/** Shortcuts beside the title on wide screens; stages without settings here are plain, muted text. */
export function RuleStageLinks({ enabled }: { enabled: RuleStageId[] }) {
  return (
    <nav aria-label="처리 단계">
      <ol className="flex flex-wrap justify-end gap-x-3.5 text-meta">
        {RULE_STAGES.map((stage) => {
          const label = `${stage.number} ${stage.title}`;
          return (
            <li key={stage.id} className="whitespace-nowrap">
              {enabled.includes(stage.id) ? (
                <button
                  type="button"
                  className="h-8 text-primary-strong underline decoration-primary/40 underline-offset-3 hover:decoration-current"
                  title={stage.summary}
                  onClick={() => showStage(stage.id)}
                >
                  {label}
                </button>
              ) : (
                <span className="inline-flex h-8 items-center text-muted-foreground">
                  {label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** One processing stage: its name and when it runs, then its settings. */
export function RuleStage({
  stages,
  help,
  children,
}: {
  /** Usually one stage; settings shared by several stages list them all. */
  stages: RuleStageId[];
  help?: ReactNode;
  children: ReactNode;
}) {
  const shown = RULE_STAGES.filter((stage) => stages.includes(stage.id));
  return (
    <section
      aria-label={shown.map((stage) => stage.title).join(" · ")}
      className="relative scroll-mt-2 border-t border-border-strong first:border-t-0 lg:px-5 lg:pb-2"
    >
      {shown.map((stage) => (
        <span key={stage.id} id={stageAnchor(stage.id)} className="sr-only" />
      ))}
      <div className="flex min-h-12 items-center gap-x-2 max-lg:border-b max-lg:border-border max-lg:px-3 lg:min-h-11.25 lg:flex-wrap">
        <h3 className="flex shrink-0 items-center gap-1.5 text-base font-semibold lg:text-sm">
          {shown.map((stage) => `${stage.number} ${stage.title}`).join(" · ")}
          {help}
        </h3>
        <p className="text-meta text-muted-foreground max-lg:hidden">
          {shown.map((stage) => stage.when).join(" · ")}
        </p>
        {/* Two stages in one leave no room for it on a phone. */}
        {shown.length === 1 ? (
          <p className="min-w-0 truncate text-sm text-muted-foreground lg:hidden">
            {shown[0].summary}
          </p>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** One setting: its name with a help popover, then its input. */
export function RuleRow({
  label,
  help,
  alignTop = false,
  phone = "block",
  count,
  phoneNote,
  children,
}: {
  label: string;
  help: ReactNode;
  alignTop?: boolean;
  /**
   * Below 1024px: `line` has the control at the end of the name's line, `block` below it, `list`
   * edge to edge below it.
   */
  phone?: "line" | "block" | "list";
  /** How many entries a list has, for phones. */
  count?: number;
  phoneNote?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:border-b lg:border-border-subtle lg:py-1.5 lg:last:border-b-0 xl:grid-cols-[12.5rem_minmax(0,1fr)]",
        alignTop ? "lg:items-start" : "lg:items-center",
        phone !== "list" &&
          "max-lg:border-b max-lg:border-border-subtle max-lg:px-3",
        phone === "line" &&
          "max-lg:flex max-lg:min-h-13 max-lg:items-center max-lg:justify-between max-lg:gap-3 max-lg:py-1",
        phone === "block" && "max-lg:py-2.5",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-x-1.5 text-base lg:min-h-8 lg:text-sm lg:font-semibold",
          phone === "list" &&
            "min-h-12 border-b border-border px-3 font-semibold lg:border-b-0 lg:px-0",
          phone === "line" && "min-w-0 flex-wrap",
        )}
      >
        <span className="flex items-center gap-1.5">
          {label}
          {help}
        </span>
        {count == null ? null : (
          <span className="text-sm font-normal text-muted-foreground lg:hidden">
            {count}개
          </span>
        )}
        {phoneNote ? (
          <span className="w-full text-sm text-muted-foreground lg:hidden">
            {phoneNote}
          </span>
        ) : null}
      </div>
      <div
        className={cn(
          "min-w-0",
          phone === "block" && "max-lg:mt-1.5",
          phone === "line" && "max-lg:shrink-0",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * The scroll area help popovers render into. It clips them, so a popover scrolled under the
 * stage bar or the save bar is hidden instead of covering them.
 */
export const RuleHelpContainer = createContext<HTMLElement | null>(null);

/** A small (i) button that opens when a setting is used and an example. */
export function RuleHelp({
  topic,
  when,
  example,
  wide = false,
  contentClassName,
  children,
}: {
  topic: string;
  when?: ReactNode;
  example?: ReactNode;
  wide?: boolean;
  /** Extra classes for the popover, e.g. a width that fits a sample sheet. */
  contentClassName?: string;
  children?: ReactNode;
}) {
  const container = useContext(RuleHelpContainer);
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${topic} 설명`}
        className="relative inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground after:absolute after:-inset-2 after:content-[''] hover:text-foreground max-lg:after:-inset-3"
      >
        <Info className="size-4" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        container={container}
        aria-label={`${topic} 설명`}
        className={cn(
          "w-96 space-y-2 leading-relaxed",
          wide && "w-[36rem]",
          contentClassName,
          // Never wider than the space it may use (narrow on phones); wide sample sheets scroll.
          "max-w-(--radix-popover-content-available-width) overflow-x-auto",
        )}
      >
        {when ? <HelpPart title="하는 일">{when}</HelpPart> : null}
        {example ? <HelpPart title="예시">{example}</HelpPart> : null}
        {children}
      </PopoverContent>
    </Popover>
  );
}

/**
 * A small before → after table for help popovers: what the result sheet says, and what the
 * matching reads from it. The last column is the outcome and is emphasised.
 */
type OutcomeCell = { outcome: boolean; text: string };

/** A table cell marking an outcome: kept as a candidate (true) or left out (false). */
export function outcome(ok: boolean, text: string): OutcomeCell {
  return { outcome: ok, text };
}

function isOutcome(cell: unknown): cell is OutcomeCell {
  return typeof cell === "object" && cell !== null && "outcome" in cell;
}

export function ExampleTable({
  columns,
  rows,
  note,
}: {
  columns: string[];
  rows: (ReactNode | OutcomeCell)[][];
  note?: ReactNode;
}) {
  return (
    <div>
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="bg-panel text-left text-foreground-subtle">
            {columns.map((column, index) => (
              <th
                key={column}
                scope="col"
                className={cn(
                  "px-2 py-1 font-semibold",
                  index === columns.length - 1 && "text-primary-strong",
                )}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-panel">
              {row.map((cell, index) => (
                <td
                  key={index}
                  className={cn(
                    "px-2 py-1 align-top",
                    index === row.length - 1 && "font-semibold",
                  )}
                >
                  {isOutcome(cell) ? (
                    <Outcome ok={cell.outcome}>{cell.text}</Outcome>
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {note ? (
        <p className="mt-1 text-xs text-muted-foreground">{note}</p>
      ) : null}
    </div>
  );
}

function Outcome({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span className={ok ? "text-primary-strong" : "text-destructive"}>
      {ok ? "○ " : "✕ "}
      {children}
    </span>
  );
}

function HelpPart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-bold text-primary-strong">{title}</p>
      <div>{children}</div>
    </div>
  );
}

/** Common rules a house stage also uses, summarised with a way to edit them. */
export function CommonRuleSummary({
  children,
  onOpen,
}: {
  children: ReactNode;
  onOpen: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center text-sm max-lg:gap-x-2 max-lg:px-3 max-lg:py-1 max-lg:text-muted-foreground lg:min-h-11">
      <span className="text-muted-foreground lg:w-48 lg:text-meta xl:w-50">
        공통 규칙
      </span>
      <span>{children}</span>
      <button
        type="button"
        className="text-primary-strong max-lg:ml-auto max-lg:h-11 lg:ml-3 lg:h-8 lg:underline lg:decoration-primary/40 lg:underline-offset-3 lg:hover:decoration-current"
        onClick={onOpen}
      >
        공통 규칙에서 수정
      </button>
    </div>
  );
}
