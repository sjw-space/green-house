/** One of the two lists. Its columns follow its own width: the photo beside it can be turned off. */
export const pane = "relative @container flex min-h-0 min-w-0 flex-col";
export const scrollPane =
  "table-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary";
/** One line a row. The heads stay at the top while the list scrolls. */
export const matchingTable =
  "w-full table-fixed border-separate border-spacing-0 text-sm tabular-nums [&_:is(td,th)]:border-b [&_:is(td,th)]:border-border-subtle [&_:is(td,th)]:px-1 [&_tbody_:is(td,th)]:h-9 [&_tbody_:is(td,th)]:whitespace-nowrap [&_thead_th]:h-7.5 [&_thead_th]:bg-white [&_thead_th]:text-left [&_thead_th]:text-meta [&_thead_th]:font-normal [&_thead_th]:whitespace-nowrap [&_thead_th]:text-muted-foreground";
export const groupButton =
  "flex h-8 w-full items-center gap-2 pr-3 pl-2.5 text-left text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary";

/** What a row looks like. What is done is grey, so that what is left stands out. */
export function matchingRow({
  selected,
  highlighted,
  done,
}: {
  selected: boolean;
  /** Joined to what is being looked at in the other list. */
  highlighted: boolean;
  done: boolean;
}) {
  if (selected) return "bg-accent";
  return `${highlighted ? "bg-panel" : "hover:bg-panel"} ${done ? "text-muted-foreground" : ""}`;
}

export type LotCandidateLabel = "후보" | "추천";

export function searchKey(value: string) {
  return value.toLocaleLowerCase("ko-KR").replaceAll(/[#\s]/g, "");
}

export function toggleKey<T>(keys: Set<T>, key: T) {
  const next = new Set(keys);
  if (!next.delete(key)) next.add(key);
  return next;
}

export function formatAmount(value: number | null | undefined) {
  return value == null ? "–" : value.toLocaleString("ko-KR");
}
