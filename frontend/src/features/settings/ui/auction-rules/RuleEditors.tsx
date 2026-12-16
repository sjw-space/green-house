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
    ? "grid-cols-[9rem_minmax(0,1fr)_1.5rem_minmax(0,1fr)_4.5rem]"
    : "grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)_4.5rem]";
  return (
    <div>
      <div
        aria-hidden="true"
        className={cn(
          "grid gap-2 px-1 pb-1 text-xs font-semibold text-muted-foreground",
          columns,
        )}
      >
        {withGenus ? <span>속 (선택)</span> : null}
        <span>결과지 표기</span>
        <span />
        <span>바꿀 이름</span>
        <span />
      </div>
      <ul className="space-y-2">
        {rows.map((row, index) => (
          <li key={index} className={cn("grid items-center gap-2", columns)}>
            {withGenus ? (
              <Input
                aria-label={`${label} ${index + 1}행 속`}
                placeholder="전체"
                value={row.genus ?? ""}
                onChange={(event) =>
                  update(index, { genus: event.target.value })
                }
              />
            ) : null}
            <Input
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
              aria-label={`${label} ${index + 1}행 바꿀 이름`}
              value={row.target}
              onChange={(event) =>
                update(index, { target: event.target.value })
              }
            />
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
            >
              삭제
            </Button>
          </li>
        ))}
      </ul>
      {rows.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">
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
      className="mt-2 h-10"
      onClick={onClick}
    >
      <Plus className="h-4 w-4" aria-hidden="true" />한 줄 추가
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
    <div className="space-y-2">
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li
            key={item}
            className="inline-flex h-9 items-center gap-1 rounded-md border border-border-subtle bg-background pl-3 text-sm font-semibold"
          >
            {item}
            <button
              type="button"
              aria-label={`${item} 빼기`}
              className="inline-flex h-9 w-9 items-center justify-center text-muted-foreground hover:text-foreground"
              onClick={() =>
                onChange(items.filter((candidate) => candidate !== item))
              }
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="py-2 text-sm text-muted-foreground">없음</li>
        ) : null}
      </ul>
      <div className="flex max-w-md gap-2">
        <Input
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
          className="h-10"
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
  onChange,
}: {
  pressed: boolean;
  label: string;
  onChange: (pressed: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={pressed}
      className="inline-flex h-10 items-center gap-2 text-sm font-semibold"
      onClick={() => onChange(!pressed)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-block h-6 w-11 shrink-0 rounded-full transition-colors",
          pressed ? "bg-primary" : "bg-neutral-soft ring-1 ring-input",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-[left]",
            pressed ? "left-[1.375rem]" : "left-0.5",
          )}
        />
      </span>
      {label}
    </button>
  );
}
