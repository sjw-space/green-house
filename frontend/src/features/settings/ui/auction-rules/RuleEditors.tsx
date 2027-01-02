"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { cn } from "@/shared/lib/cn";
import type { AliasRow } from "../../lib/auctionRulesDraft";

export function AliasRowsEditor({
  label,
  rows,
  withGenus = false,
  onChange,
}: {
  label: string;
  rows: AliasRow[];
  /** Shows an optional genus column that limits the alias to that genus. */
  withGenus?: boolean;
  onChange: (rows: AliasRow[]) => void;
}) {
  function update(index: number, patch: Partial<AliasRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }
  const columns = withGenus
    ? "grid-cols-[8rem_minmax(0,1fr)_1rem_minmax(0,1fr)_2.25rem] max-sm:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)_2.25rem]"
    : "grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)_2.25rem]";
  // Phones: the genus takes its own line above the two names, the delete button beside it.
  const genusCell = "max-sm:col-span-3";
  const deleteCell = withGenus ? "max-sm:col-start-4 max-sm:row-start-1" : "";
  return (
    <div className="lg:max-w-[47.5rem]">
      <div
        aria-hidden="true"
        className={cn(
          "grid gap-1.5 px-1 pb-0.5 text-xs font-semibold text-muted-foreground lg:px-0 lg:text-meta lg:font-normal",
          columns,
        )}
      >
        {withGenus ? <span className={genusCell}>속 (선택)</span> : null}
        <span>결과지 표기</span>
        <span />
        <span>바꿀 이름</span>
        <span className={deleteCell} />
      </div>
      <ul className={cn("space-y-1", withGenus && "max-sm:space-y-2.5")}>
        {rows.map((row, index) => (
          <li key={index} className={cn("grid items-center gap-1.5", columns)}>
            {withGenus ? (
              <Input
                className={cn("h-9 lg:h-8", genusCell)}
                aria-label={`${label} ${index + 1}행 속`}
                placeholder="전체"
                value={row.genus ?? ""}
                onChange={(event) =>
                  update(index, { genus: event.target.value })
                }
              />
            ) : null}
            <Input
              className="h-9 lg:h-8"
              aria-label={`${label} ${index + 1}행 결과지 표기`}
              value={row.source}
              onChange={(event) =>
                update(index, { source: event.target.value })
              }
            />
            <span
              aria-hidden="true"
              className="text-center text-muted-foreground"
            >
              →
            </span>
            <Input
              className="h-9 lg:h-8"
              aria-label={`${label} ${index + 1}행 바꿀 이름`}
              value={row.target}
              onChange={(event) =>
                update(index, { target: event.target.value })
              }
            />
            <DeleteRowButton
              className={deleteCell}
              label={`${label} ${index + 1}행 삭제`}
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
            />
          </li>
        ))}
      </ul>
      {rows.length === 0 ? (
        <p className="py-1 text-sm text-muted-foreground">
          등록된 {label}이 없습니다.
        </p>
      ) : null}
      <AddRowButton
        onClick={() =>
          onChange([
            ...rows,
            withGenus
              ? { source: "", target: "", genus: "" }
              : { source: "", target: "" },
          ])
        }
      />
    </div>
  );
}

export function AddRowButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      className="mt-1.5 h-9 lg:h-8"
      onClick={onClick}
    >
      <Plus className="h-4 w-4 lg:hidden" aria-hidden="true" />한 줄 추가
    </Button>
  );
}

export function DeleteRowButton({
  label,
  className,
  onClick,
}: {
  label: string;
  className?: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className={cn("h-9 w-9 px-0 lg:h-8 lg:w-8", className)}
      aria-label={label}
      title="삭제"
      onClick={onClick}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}

export function TagListEditor({
  label,
  placeholder,
  items,
  onChange,
}: {
  label: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
}) {
  const [value, setValue] = useState("");
  const trimmed = value.trim();
  function add() {
    if (!trimmed || items.includes(trimmed)) return;
    onChange([...items, trimmed]);
    setValue("");
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <ul className="contents">
        {items.map((item) => (
          <li
            key={item}
            className="inline-flex h-8 items-center rounded-md border border-border-subtle bg-white pl-2.5 text-sm font-semibold lg:border-input lg:font-normal"
          >
            {item}
            <button
              type="button"
              aria-label={`${item} 빼기`}
              className="inline-flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
              onClick={() =>
                onChange(items.filter((candidate) => candidate !== item))
              }
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="text-sm text-muted-foreground">없음</li>
        ) : null}
      </ul>
      <div className="flex w-full max-w-xs gap-1.5">
        <Input
          className="h-8"
          aria-label={label}
          placeholder={placeholder}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            add();
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="h-8"
          disabled={!trimmed || items.includes(trimmed)}
          onClick={add}
        >
          추가
        </Button>
      </div>
    </div>
  );
}

export function ToggleButton({
  pressed,
  label,
  ariaLabel,
  onChange,
}: {
  pressed: boolean;
  label: string;
  /** Accessible name when the visible label is only a state such as 켬. */
  ariaLabel?: string;
  onChange: (pressed: boolean) => void;
}) {
  return (
    <>
      <label className="inline-flex h-8 items-center gap-2 text-sm max-lg:hidden">
        <input
          type="checkbox"
          aria-label={ariaLabel}
          checked={pressed}
          className="h-4 w-4 accent-primary"
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
      {/* Phones: a switch. */}
      <button
        type="button"
        role="switch"
        aria-checked={pressed}
        aria-label={ariaLabel}
        className="inline-flex h-8 items-center gap-2 text-sm font-semibold lg:hidden"
        onClick={() => onChange(!pressed)}
      >
        <span
          aria-hidden="true"
          className={cn(
            "relative inline-block h-5 w-9 shrink-0 rounded-full transition-colors",
            pressed ? "bg-primary" : "bg-neutral-soft ring-1 ring-input",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-[left]",
              pressed ? "left-[1.125rem]" : "left-0.5",
            )}
          />
        </span>
        {label}
      </button>
    </>
  );
}
