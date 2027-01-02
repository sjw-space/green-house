const head =
  "sticky top-0 z-1 h-7.5 border-b border-border-subtle bg-white px-2 text-meta font-normal break-keep text-muted-foreground";
const cell = "h-9 border-b border-border-subtle px-2 py-1";

/** 넓은 화면의 표. 글자를 자르지 않고, 좁으면 이름이 줄을 바꾼다. */
export const wideTable = {
  table: "w-full border-separate border-spacing-0 text-sm tabular-nums",
  noHead: `${head} w-10 pl-0 text-right whitespace-nowrap`,
  no: `${cell} pl-0 text-right text-muted-foreground`,
  nameHead: `${head} text-left`,
  name: `${cell} text-left break-keep`,
  numberHead: `${head} text-right`,
  number: `${cell} text-right whitespace-nowrap`,
} as const;
