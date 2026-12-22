"use client";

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

/** Stage strip; stages without settings on this screen stay visible but dashed. */
export function RuleStageNav({
  enabled,
  note,
}: {
  enabled: RuleStageId[];
  note?: string;
}) {
  return (
    <nav
      aria-label="처리 단계"
      className="border-b border-border-subtle bg-[#f7f9f6] px-4 py-2"
    >
      {/* Phones: one scrolling row of stage names; the summaries stay on wider screens. */}
      <ol className="scrollbar-hidden grid grid-cols-5 gap-1.5 text-xs max-lg:-mx-4 max-lg:flex max-lg:overflow-x-auto max-lg:px-4">
        {RULE_STAGES.map((stage) => {
          const label = (
            <>
              <b
                className={
                  enabled.includes(stage.id) ? "text-[#246b38]" : undefined
                }
              >
                {stage.number} {stage.title}
              </b>
              <span className="block truncate max-lg:hidden">
                {stage.summary}
              </span>
            </>
          );
          return (
            <li key={stage.id} className="min-w-0 max-lg:shrink-0">
              {enabled.includes(stage.id) ? (
                <button
                  type="button"
                  className="w-full rounded-md border border-border-subtle bg-white px-2.5 py-1.5 text-left text-[#5c6a60] hover:border-[#2f8a4a]"
                  onClick={() =>
                    document
                      .getElementById(stageAnchor(stage.id))
                      ?.scrollIntoView({ block: "start" })
                  }
                >
                  {label}
                </button>
              ) : (
                <div className="rounded-md border border-dashed border-border-subtle px-2.5 py-1.5 text-muted-foreground">
                  {label}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {note ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{note}</p>
      ) : null}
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
      className="relative grid scroll-mt-2 gap-x-5 gap-y-1 border-t border-border-subtle py-3 first:border-t-0 lg:grid-cols-[12rem_minmax(0,1fr)]"
    >
      {shown.map((stage) => (
        <span key={stage.id} id={stageAnchor(stage.id)} className="sr-only" />
      ))}
      <div>
        <h3 className="flex items-center gap-1 text-sm font-semibold">
          {shown.map((stage) => `${stage.number} ${stage.title}`).join(" · ")}
          {help}
        </h3>
        <p className="text-xs text-muted-foreground">
          {shown.map((stage) => stage.when).join(" · ")}
        </p>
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
  children,
}: {
  label: string;
  help: ReactNode;
  alignTop?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid gap-x-3 gap-y-1 border-b border-dashed border-[#e7ebe4] py-1.5 last:border-b-0 sm:grid-cols-[12rem_minmax(0,1fr)]",
        alignTop ? "items-start" : "items-center",
      )}
    >
      <span
        className={cn(
          "flex items-center gap-1 text-sm font-semibold",
          alignTop && "sm:pt-2",
        )}
      >
        {label}
        {help}
      </span>
      <div className="min-w-0">{children}</div>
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
        // globals.css gives every button a 20px min-height outside any layer,
        // which a Tailwind utility cannot override.
        style={{ minHeight: 0 }}
        className="relative inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-[#9fb0a3] bg-white text-[10px] leading-none font-bold text-[#246b38] after:absolute after:-inset-2.5 after:content-[''] hover:border-[#246b38]"
      >
        i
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
          <tr className="bg-[#f3f5f1] text-left text-[#3d4a40]">
            {columns.map((column, index) => (
              <th
                key={column}
                scope="col"
                className={cn(
                  "px-2 py-1 font-semibold",
                  index === columns.length - 1 && "text-[#246b38]",
                )}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-[#eef1ec]">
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
    <span className={ok ? "text-[#246b38]" : "text-[#9b341e]"}>
      {ok ? "○ " : "✕ "}
      {children}
    </span>
  );
}

function HelpPart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-bold text-[#246b38]">{title}</p>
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
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-[#f3f5f1] px-3 py-1.5 text-sm text-[#3d4a40]">
      <span className="rounded bg-[#e3f0e6] px-1.5 py-0.5 text-[11px] font-bold text-[#246b38]">
        공통 규칙
      </span>
      <span>{children}</span>
      <button
        type="button"
        className="ml-auto text-sm font-semibold text-[#246b38] underline-offset-2 hover:underline"
        onClick={onOpen}
      >
        공통 규칙에서 수정
      </button>
    </div>
  );
}
