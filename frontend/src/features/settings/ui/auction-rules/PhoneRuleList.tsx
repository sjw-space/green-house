"use client";

import { ArrowRight, Plus, X } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import type { AliasRow, MemoRow } from "../../lib/auctionRulesDraft";
import { CardCell, CardFields, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import { Input } from "@/shared/ui/primitives/input";
import { SheetActions, SheetContent } from "@/shared/ui/primitives/sheet";

type Field<T> = {
  key: keyof T & string;
  label: string;
  placeholder?: string;
  hint?: string;
  inputMode?: "tel";
};

/**
 * The entries of one rule below 1024px: a line each, which opens a sheet to change it. The button
 * that adds one stands on the line of the rule's name (`RuleRow phone="list"`).
 */
function PhoneRuleList<T extends Record<string, string | undefined>>({
  label,
  rows,
  fields,
  blank,
  empty,
  max,
  isComplete,
  describe,
  onChange,
}: {
  label: string;
  rows: T[];
  fields: Field<T>[];
  blank: T;
  /** Shown when there are none. */
  empty: string;
  max?: number;
  /** Whether the entry may go in the list; `others` are the rest of it. */
  isComplete: (row: T, others: T[]) => boolean;
  describe: (row: T) => ReactNode;
  onChange: (rows: T[]) => void;
}) {
  /** The line being changed; `rows.length` for a new one. */
  const [editing, setEditing] = useState<number | null>(null);
  const close = () => setEditing(null);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="absolute top-1.5 right-3 h-9"
        aria-label={`${label} 추가`}
        disabled={max != null && rows.length >= max}
        onClick={() => setEditing(rows.length)}
      >
        <Plus className="size-4" aria-hidden="true" />
        추가
      </Button>
      {rows.length === 0 ? (
        <p className="border-b border-border-subtle px-3 py-3 text-[0.9375rem] text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul>
          {rows.map((row, index) => (
            <li
              key={index}
              className="flex items-center border-b border-border-subtle pr-1"
            >
              <button
                type="button"
                aria-label={`${label} ${index + 1}행 수정`}
                className="min-h-13 min-w-0 flex-1 py-2 pl-3 text-left text-base break-keep active:bg-panel"
                onClick={() => setEditing(index)}
              >
                {describe(row)}
              </button>
              <button
                type="button"
                aria-label={`${label} ${index + 1}행 삭제`}
                className="flex size-11 shrink-0 items-center justify-center text-foreground-subtle active:bg-panel"
                onClick={() => onChange(rows.filter((_, at) => at !== index))}
              >
                <X className="size-4.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        {editing === null ? null : (
          <SheetContent title={label}>
            <EntryForm
              fields={fields}
              start={rows[editing] ?? blank}
              submitLabel={editing === rows.length ? "추가" : "완료"}
              isComplete={(row) =>
                isComplete(
                  row,
                  rows.filter((_, at) => at !== editing),
                )
              }
              onSubmit={(row) => {
                onChange(
                  editing === rows.length
                    ? [...rows, row]
                    : rows.map((current, at) =>
                        at === editing ? row : current,
                      ),
                );
                close();
              }}
            />
          </SheetContent>
        )}
      </Dialog>
    </>
  );
}

function EntryForm<T extends Record<string, string | undefined>>({
  fields,
  start,
  submitLabel,
  isComplete,
  onSubmit,
}: {
  fields: Field<T>[];
  start: T;
  submitLabel: string;
  isComplete: (row: T) => boolean;
  onSubmit: (row: T) => void;
}) {
  const [row, setRow] = useState(start);
  const complete = isComplete(row);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (complete) onSubmit(row);
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <DialogDescription className="sr-only">
        바꾼 내용은 화면 아래 저장을 눌러야 적용됩니다.
      </DialogDescription>
      <CardFields className="[--card-label:7rem]">
        <CardRow>
          {fields.map((field) => (
            <CardCell
              as="label"
              key={field.key}
              label={field.label}
              hint={field.hint}
            >
              <Input
                aria-label={field.label}
                autoComplete="off"
                inputMode={field.inputMode}
                placeholder={field.placeholder}
                value={row[field.key] ?? ""}
                onChange={(event) =>
                  setRow({ ...row, [field.key]: event.target.value })
                }
              />
            </CardCell>
          ))}
        </CardRow>
      </CardFields>
      <SheetActions>
        <Button
          type="submit"
          className="h-12 w-full text-base"
          disabled={!complete}
        >
          {submitLabel}
        </Button>
      </SheetActions>
    </form>
  );
}

/** What the result sheet says, and what it is read as. */
function Change({
  from,
  to,
  note,
}: {
  from: string;
  to: string;
  note?: string | null;
}) {
  return (
    <>
      {from}{" "}
      <ArrowRight
        aria-label="→"
        className="inline size-4 align-[-0.15em] text-muted-foreground"
      />{" "}
      <b className="font-semibold">{to}</b>
      {note ? (
        <span className="ml-1.5 text-sm text-muted-foreground">{note}</span>
      ) : null}
    </>
  );
}

const filled = (value: string | undefined) => Boolean(value?.trim());

export function PhoneAliasRows({
  label,
  rows,
  withGenus,
  onChange,
}: {
  label: string;
  rows: AliasRow[];
  withGenus: boolean;
  onChange: (rows: AliasRow[]) => void;
}) {
  return (
    <PhoneRuleList
      label={label}
      rows={rows}
      blank={
        withGenus
          ? { source: "", target: "", genus: "" }
          : { source: "", target: "" }
      }
      empty="없음"
      fields={[
        { key: "source", label: "결과지 표기" },
        { key: "target", label: "바꿀 이름" },
        ...(withGenus
          ? [{ key: "genus" as const, label: "속 (선택)", placeholder: "전체" }]
          : []),
      ]}
      isComplete={(row) => filled(row.source) && filled(row.target)}
      describe={(row) => (
        <Change
          from={row.source}
          to={row.target}
          note={row.genus ? `${row.genus}만` : null}
        />
      )}
      onChange={onChange}
    />
  );
}

export function PhoneMemoRows({
  rows,
  onChange,
}: {
  rows: MemoRow[];
  onChange: (rows: MemoRow[]) => void;
}) {
  return (
    <PhoneRuleList
      label="메모 줄임말"
      rows={rows}
      blank={{ genus: "", source: "", varieties: "" }}
      empty="없음"
      fields={[
        { key: "source", label: "메모에 적힌 말" },
        {
          key: "varieties",
          label: "읽을 품종",
          placeholder: "품종 없음",
          hint: "쉼표로 여러 개",
        },
        { key: "genus", label: "속 (선택)", placeholder: "전체" },
      ]}
      isComplete={(row) => filled(row.source)}
      describe={(row) => (
        <Change
          from={row.source}
          to={row.varieties || "품종 없음"}
          note={row.genus ? `${row.genus}만` : null}
        />
      )}
      onChange={onChange}
    />
  );
}

/** Names or numbers, each once. */
export function PhoneValueList({
  label,
  field,
  items,
  empty = "없음",
  max,
  inputMode,
  onChange,
}: {
  label: string;
  /** What one of them is called. */
  field: string;
  items: string[];
  empty?: string;
  max?: number;
  inputMode?: "tel";
  onChange: (items: string[]) => void;
}) {
  return (
    <PhoneRuleList
      label={label}
      rows={items.map((value) => ({ value }))}
      blank={{ value: "" }}
      empty={empty}
      max={max}
      fields={[{ key: "value", label: field, inputMode }]}
      isComplete={(row, others) =>
        filled(row.value) &&
        !others.some((other) => other.value === row.value.trim())
      }
      describe={(row) => row.value}
      onChange={(rows) => onChange(rows.map((row) => row.value.trim()))}
    />
  );
}
