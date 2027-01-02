"use client";

import { useEffect, useRef, useState } from "react";
import {
  type Column,
  type ColumnOrderState,
  type ColumnSizingState,
  type Table,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  GripVertical,
  Settings2,
} from "lucide-react";
import { useBackLayer } from "@/shared/lib/useBackLayer";
import { Button } from "@/shared/ui/primitives/button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

type PersistedColumnSettings = {
  columnOrder?: ColumnOrderState;
  columnSizing?: ColumnSizingState;
  columnVisibility?: VisibilityState;
};

export const ROW_NUMBER_COLUMN_ID = "__rowNumber";

/** Rows per page of the list. The value stays in the list's own URL state. */
export type DataTablePageSizeSetting = {
  value: number;
  options: number[];
  onChange: (pageSize: number) => void;
};

export function DataTableColumnMenu<TData>({
  iconOnly = false,
  label,
  table,
  pageSize,
  columnsOnMobile = true,
}: {
  iconOnly?: boolean;
  label?: string;
  table: Table<TData>;
  pageSize?: DataTablePageSizeSetting;
  /** False when the phone shows cards, so the column settings do not apply there. */
  columnsOnMobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draggingColumnId, setDraggingColumnId] = useState<string | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  useBackLayer(open, () => setOpen(false));
  const configurableColumns = table
    .getAllLeafColumns()
    .filter((column) => column.columnDef.meta?.hideable !== false);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        target instanceof Node &&
        rootRef.current &&
        !rootRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);

    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  function moveColumn(columnId: string, direction: -1 | 1) {
    if (columnId === ROW_NUMBER_COLUMN_ID) {
      return;
    }
    const visibleOrder = completeColumnOrder(table);
    const index = visibleOrder.indexOf(columnId);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex <= 0 || nextIndex >= visibleOrder.length) {
      return;
    }
    const nextOrder = [...visibleOrder];
    nextOrder.splice(index, 1);
    nextOrder.splice(nextIndex, 0, columnId);
    table.setColumnOrder(ensureRowNumberColumnOrder(nextOrder));
  }

  function reorderColumn(sourceId: string, targetId: string) {
    if (sourceId === targetId || sourceId === ROW_NUMBER_COLUMN_ID) {
      return;
    }
    const visibleOrder = completeColumnOrder(table);
    const sourceIndex = visibleOrder.indexOf(sourceId);
    const targetIndex = visibleOrder.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0) {
      return;
    }
    const nextOrder = [...visibleOrder];
    nextOrder.splice(sourceIndex, 1);
    nextOrder.splice(Math.max(targetIndex, 1), 0, sourceId);
    table.setColumnOrder(ensureRowNumberColumnOrder(nextOrder));
  }

  return (
    <div
      ref={rootRef}
      className={`relative ${!pageSize && !columnsOnMobile ? "max-lg:hidden" : ""}`}
      onBlur={(event) => {
        if (draggingColumnId) {
          return;
        }
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <button
        className={`flex h-8 items-center justify-center rounded-sm border border-input bg-white text-foreground-subtle hover:bg-panel focus-visible:relative focus-visible:z-1 max-lg:h-11 ${label && !iconOnly ? "gap-1.5 px-3 text-sm" : "w-8 max-lg:w-11"}`}
        type="button"
        aria-label={label ?? "열 설정"}
        aria-expanded={open}
        title={label ?? "열 설정"}
        onClick={() => setOpen((value) => !value)}
      >
        {label && !iconOnly ? (
          <>
            <Columns3
              className="h-4 w-4"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            {label}
          </>
        ) : null}
        <Settings2 className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
      </button>
      {open ? (
        <div className="absolute top-full right-0 z-30 mt-1 w-80 max-w-[calc(100vw-1.5rem)] rounded-sm border border-input bg-white text-sm text-foreground shadow-lg">
          {pageSize ? (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 border-border px-4 py-2.5 ${columnsOnMobile ? "border-b" : "lg:border-b"}`}
            >
              <div>
                <p className="font-semibold">페이지당 표시</p>
                <p className="text-meta text-muted-foreground">
                  이 목록에만 적용
                </p>
              </div>
              <SegmentedControl
                label="페이지당 표시"
                value={String(pageSize.value)}
                options={pageSize.options.map((option) => ({
                  value: String(option),
                  label: `${option}개`,
                }))}
                onChange={(value) => pageSize.onChange(Number(value))}
              />
            </div>
          ) : null}
          <div
            className={`px-4 py-2.5 ${columnsOnMobile ? "" : "max-lg:hidden"}`}
          >
            <div className="mb-1 flex items-center justify-between">
              <p className="font-semibold">열 설정</p>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => table.resetColumnSizing()}
                >
                  너비 초기화
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    table.resetColumnVisibility();
                    table.resetColumnOrder();
                    table.resetColumnSizing();
                  }}
                >
                  모두 초기화
                </Button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {configurableColumns.map((column) => {
                const isDragging = draggingColumnId === column.id;
                const reorderable =
                  column.columnDef.meta?.reorderable !== false;
                const showDropPreview =
                  draggingColumnId != null &&
                  dragOverColumnId === column.id &&
                  draggingColumnId !== column.id;

                return (
                  <div
                    key={column.id}
                    className={`relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-sm py-0.5 ${
                      isDragging ? "bg-panel opacity-70" : ""
                    } ${showDropPreview ? "bg-accent" : ""}`}
                    draggable={reorderable}
                    onDragStart={() => setDraggingColumnId(column.id)}
                    onDragEnd={() => {
                      setDraggingColumnId(null);
                      setDragOverColumnId(null);
                    }}
                    onDragEnter={() => setDragOverColumnId(column.id)}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragOverColumnId(column.id);
                    }}
                    onDrop={() => {
                      if (draggingColumnId) {
                        reorderColumn(draggingColumnId, column.id);
                      }
                      setDraggingColumnId(null);
                      setDragOverColumnId(null);
                    }}
                  >
                    {showDropPreview ? (
                      <span className="absolute inset-x-0 -top-px h-0.5 bg-primary" />
                    ) : null}
                    {reorderable ? (
                      <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground" />
                    ) : (
                      <span className="h-4 w-4" />
                    )}
                    <label className="flex h-8 min-w-0 items-center gap-2">
                      <input
                        className="h-4 w-4 accent-primary"
                        type="checkbox"
                        checked={column.getIsVisible()}
                        disabled={!column.getCanHide()}
                        onChange={column.getToggleVisibilityHandler()}
                      />
                      <span className="truncate">{columnLabel(column)}</span>
                    </label>
                    {reorderable ? (
                      <div className="flex">
                        <button
                          className="flex size-8 items-center justify-center rounded-l-sm border border-input hover:bg-panel"
                          type="button"
                          aria-label="위로 이동"
                          onClick={() => moveColumn(column.id, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          className="-ml-px flex size-8 items-center justify-center rounded-r-sm border border-input hover:bg-panel"
                          type="button"
                          aria-label="아래로 이동"
                          onClick={() => moveColumn(column.id, 1)}
                        >
                          <ArrowDown
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function columnLabel<TData>(column: Column<TData, unknown>) {
  const header = column.columnDef.header;
  return typeof header === "string" ? header : column.id;
}

function completeColumnOrder<TData>(table: Table<TData>) {
  const currentOrder = table.getState().columnOrder;
  const allColumnIds = table.getAllLeafColumns().map((column) => column.id);
  const orderedIds = currentOrder.filter((columnId) =>
    allColumnIds.includes(columnId),
  );
  const missingIds = allColumnIds.filter(
    (columnId) => !orderedIds.includes(columnId),
  );

  return ensureRowNumberColumnOrder([...orderedIds, ...missingIds]);
}

export function ensureRowNumberColumnOrder(order: ColumnOrderState) {
  return [
    ROW_NUMBER_COLUMN_ID,
    ...order.filter((columnId) => columnId !== ROW_NUMBER_COLUMN_ID),
  ];
}

export function fitColumnToContent<TData>(
  root: HTMLElement | null,
  table: Table<TData>,
  column: Column<TData, unknown>,
) {
  if (!root) {
    return;
  }

  const columnId = escapeSelector(column.id);
  const elements = root.querySelectorAll<HTMLElement>(
    `[data-column-content="${columnId}"]`,
  );
  const contentWidth = Array.from(elements).reduce(
    (maxWidth, element) => Math.max(maxWidth, Math.ceil(element.scrollWidth)),
    0,
  );
  const resizeHandleAllowance = 20;
  const maxSize = column.columnDef.maxSize ?? 600;
  const nextSize = Math.min(
    Math.max(contentWidth + resizeHandleAllowance, 40),
    maxSize,
  );

  table.setColumnSizing((current) => ({
    ...current,
    [column.id]: nextSize,
  }));
}

function escapeSelector(value: string) {
  return typeof CSS !== "undefined" && CSS.escape
    ? CSS.escape(value)
    : value.replace(/["\\]/g, "\\$&");
}

export function readColumnSettings(
  settingsKey: string,
): PersistedColumnSettings {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(storageKey(settingsKey));
    return raw ? (JSON.parse(raw) as PersistedColumnSettings) : {};
  } catch {
    return {};
  }
}

export function writeColumnSettings(
  settingsKey: string,
  settings: PersistedColumnSettings,
) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(
      storageKey(settingsKey),
      JSON.stringify(settings),
    );
  } catch {
    // 저장소를 사용할 수 없는 환경에서도 테이블 설정은 현재 세션에서 유지한다.
  }
}

function storageKey(settingsKey: string) {
  return `green-house:data-table:${settingsKey}`;
}
