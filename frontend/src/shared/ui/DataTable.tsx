"use client";

import type { ReactNode, TouchEvent } from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnOrderState,
  type ColumnSizingState,
  type Header,
  type Row,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { scrollToMiddle } from "@/shared/lib/scrollToMiddle";
import { PaginationControls } from "@/shared/ui/PaginationControls";
import { PhoneTopBar, usePhoneTopBar } from "./PhoneTopBar";
import { EmptyListState } from "./EmptyListState";
import {
  DataTableColumnMenu,
  ROW_NUMBER_COLUMN_ID,
  ensureRowNumberColumnOrder,
  fitColumnToContent,
  readColumnSettings,
  writeColumnSettings,
} from "./DataTableColumnMenu";

export type DataTableToolbar =
  | ReactNode
  | ((columnSettings: ReactNode) => ReactNode);

/** headerToolbar는 머리글 전체를 직접 그리므로 actions와 함께 받지 않는다. */
type DataTableHeaderProps =
  | { actions?: ReactNode; headerToolbar?: undefined }
  | {
      actions?: never;
      headerToolbar: (
        columnSettings: ReactNode,
        heading: ReactNode,
      ) => ReactNode;
    };

type DataTableProps<TData> = DataTableHeaderProps & {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  emptyAction?: ReactNode;
  emptyMessage: string;
  filteredEmptyMessage?: string;
  hasAppliedFilters?: boolean;
  errorMessage?: string | null;
  getRowId?: (row: TData) => string;
  isLoading?: boolean;
  manualSorting?: boolean;
  onRowClick?: (row: TData) => void;
  onSortingChange?: (sorting: SortingState) => void;
  pageIndex?: number;
  pageSize?: number;
  pageSizeOptions?: number[];
  selectedRowId?: string | null;
  /** Brings a row selected from elsewhere (a link, a moved page) into view once it is listed. */
  scrollToSelected?: boolean;
  settingsKey: string;
  sorting?: SortingState;
  title: ReactNode;
  /** Status tabs (`FilterTabs`) shown in place of the title; only for a `section`. */
  filterTabs?: ReactNode;
  toolbar?: DataTableToolbar;
  totalLabel?: string;
  /** What the top line of a phone says after the name of the screen, when the count is not enough. */
  phoneLabel?: string;
  totalPages?: number;
  onPageChange?: (pageIndex: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  /**
   * Below 1024px rows show as lines of text (`PhoneRow`) instead of the table, which a phone would
   * cut off. Put only what tells rows apart; the detail or `mobileMore` holds the rest.
   */
  mobileCard?: (row: TData) => ReactNode;
  /** Below 1024px a tap on a line opens this under it, for rows that lead to no other screen. */
  mobileMore?: (row: TData) => ReactNode;
  /**
   * The screen's own list, not a table inside a detail or dialog. Below 1024px its count and
   * `actions` stand on the top line of the screen (`PhoneTopBar`).
   */
  pageList?: boolean;
  /**
   * A part of the detail panel itself, such as the items of a slip: on wide screens it has no frame,
   * keeps to the panel's side space, and `actions` (how to look at it) join the column settings.
   */
  section?: boolean;
};

const ROW_NUMBER_COLUMN_SIZE = 40;
/** What the first cell of a page list has on its left beyond the other cells. */
const LIST_EDGE = "8px";
/** The first cell of a detail section has nothing on its left, on phones the edge of the page. */
const SECTION_EDGE = "var(--section-edge)";

export function DataTable<TData>({
  actions,
  columns,
  data,
  emptyAction,
  emptyMessage,
  filteredEmptyMessage,
  hasAppliedFilters = false,
  errorMessage = null,
  filterTabs,
  getRowId,
  headerToolbar,
  isLoading = false,
  manualSorting = true,
  onRowClick,
  onSortingChange,
  pageIndex,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  selectedRowId,
  scrollToSelected = false,
  settingsKey,
  sorting = [],
  title,
  toolbar,
  totalLabel,
  phoneLabel = totalLabel,
  totalPages,
  onPageChange,
  onPageSizeChange,
  mobileCard,
  mobileMore,
  pageList = false,
  section = false,
}: DataTableProps<TData>) {
  const inTopBar = usePhoneTopBar() != null && pageList;
  const tableBodyRef = useRef<HTMLDivElement | null>(null);
  // The selected row already brought into view: scrolling away from it afterwards is left alone.
  const shownRowRef = useRef<string | null>(null);
  const [openRows, setOpenRows] = useState<ReadonlySet<string>>(new Set());
  const resizeTouchRef = useRef<{ columnId: string; time: number } | null>(
    null,
  );
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([]);
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const [restoredSettingsKey, setRestoredSettingsKey] = useState<string | null>(
    null,
  );
  const rowNumberOffset =
    pageIndex != null && pageSize != null ? pageIndex * pageSize : 0;
  const tableColumns = useMemo<ColumnDef<TData, unknown>[]>(
    () => [
      {
        id: ROW_NUMBER_COLUMN_ID,
        header: "No.",
        size: ROW_NUMBER_COLUMN_SIZE,
        minSize: 10,
        maxSize: 96,
        enableSorting: false,
        enableResizing: true,
        cell: ({ row }) => rowNumberOffset + row.index + 1,
        meta: {
          align: "right",
          cellClassName: "text-muted-foreground",
          hideable: true,
          reorderable: false,
        },
      },
      ...columns,
    ],
    [columns, rowNumberOffset],
  );

  const table = useReactTable({
    data,
    enableSorting: Boolean(onSortingChange),
    columns: tableColumns,
    getCoreRowModel: getCoreRowModel(),
    getRowId,
    manualSorting,
    columnResizeMode: "onChange",
    state: {
      columnOrder,
      columnSizing,
      columnVisibility,
      sorting,
    },
    onColumnOrderChange: setColumnOrder,
    onColumnSizingChange: setColumnSizing,
    onColumnVisibilityChange: setColumnVisibility,
    onSortingChange: (updater) => {
      if (!onSortingChange) {
        return;
      }
      onSortingChange(
        typeof updater === "function" ? updater(sorting) : updater,
      );
    },
  });

  useEffect(() => {
    const settings = readColumnSettings(settingsKey);
    setColumnVisibility(settings.columnVisibility ?? {});
    setColumnOrder(ensureRowNumberColumnOrder(settings.columnOrder ?? []));
    setColumnSizing(settings.columnSizing ?? {});
    setRestoredSettingsKey(settingsKey);
  }, [settingsKey]);

  useEffect(() => {
    if (restoredSettingsKey !== settingsKey) {
      return;
    }
    writeColumnSettings(settingsKey, {
      columnOrder: ensureRowNumberColumnOrder(columnOrder),
      columnSizing,
      columnVisibility,
    });
  }, [
    columnOrder,
    columnSizing,
    columnVisibility,
    restoredSettingsKey,
    settingsKey,
  ]);

  useLayoutEffect(() => {
    if (!scrollToSelected) return;
    // Loading replaces the rows and with them the scroll position.
    if (isLoading) shownRowRef.current = null;
    if (!selectedRowId || shownRowRef.current === selectedRowId) return;
    const row = tableBodyRef.current?.querySelector("tr[data-selected]");
    if (!row) return;
    shownRowRef.current = selectedRowId;
    if (isRowHidden(row)) scrollToMiddle(row);
  }, [data, isLoading, scrollToSelected, selectedRowId]);

  function selectRow(row: Row<TData>) {
    // A row picked here is in view already.
    shownRowRef.current = row.id;
    onRowClick?.(row.original);
  }

  function handleResizeTouchStart(
    event: TouchEvent<HTMLButtonElement>,
    header: Header<TData, unknown>,
  ) {
    const now = Date.now();
    const lastTouch = resizeTouchRef.current;
    const isDoubleTap =
      lastTouch?.columnId === header.column.id && now - lastTouch.time < 320;

    if (isDoubleTap) {
      event.preventDefault();
      event.stopPropagation();
      resizeTouchRef.current = null;
      fitColumnToContent(tableBodyRef.current, table, header.column);
      return;
    }

    resizeTouchRef.current = {
      columnId: header.column.id,
      time: now,
    };
    header.getResizeHandler()(event);
  }

  function toggleRow(rowId: string) {
    setOpenRows((current) => {
      const next = new Set(current);
      if (!next.delete(rowId)) next.add(rowId);
      return next;
    });
  }

  function renderMobileLine(row: Row<TData>) {
    return (
      <>
        <span className="w-5.5 shrink-0 text-right text-meta leading-6 text-muted-foreground tabular-nums">
          {rowNumberOffset + row.index + 1}
        </span>
        <span className="min-w-0 flex-1">{mobileCard?.(row.original)}</span>
      </>
    );
  }

  const edge = pageList ? LIST_EDGE : section ? SECTION_EDGE : "0px";
  const hasPagination =
    pageIndex != null && pageSize != null && totalPages != null && onPageChange;
  const pageSizeSetting =
    hasPagination && pageSize != null && onPageSizeChange
      ? {
          value: pageSize,
          options: pageSizeOptions,
          onChange: onPageSizeChange,
        }
      : undefined;
  const columnSettings = (
    <DataTableColumnMenu
      iconOnly
      label="목록 설정"
      table={table}
      pageSize={pageSizeSetting}
      columnsOnMobile={!mobileCard}
    />
  );
  const heading = filterTabs ?? (
    <div className="flex h-8 min-w-0 items-center gap-2 lg:gap-1">
      <h2
        className={cn(
          "min-w-0 text-base font-semibold text-foreground",
          section ? "lg:text-sm" : "lg:text-[0.9375rem]",
        )}
      >
        {title}
      </h2>
      {totalLabel ? (
        <span
          className={cn(
            "text-sm whitespace-nowrap text-foreground-subtle",
            !section && "lg:text-[0.9375rem]",
          )}
        >
          {totalLabel}
        </span>
      ) : null}
    </div>
  );

  return (
    <section
      className={cn(
        "@container flex h-full min-h-0 min-w-0 flex-col rounded-md border border-border bg-white",
        section && "max-lg:h-auto",
        pageList &&
          "max-lg:rounded-none max-lg:border-0 flush:rounded-none flush:border-0 flush:border-r",
        section && "rounded-none border-0",
      )}
    >
      <div
        className={cn(
          "shrink-0 px-3 py-2 max-lg:border-b max-lg:border-border",
          section && "max-lg:border-border-subtle max-lg:py-1.5",
          pageList && "max-lg:py-2.5 flush:px-4",
          section && "lg:px-(--pane-x) lg:py-1.5",
          filterTabs && "pt-2 pb-0 max-lg:border-0 max-lg:px-0",
        )}
      >
        {headerToolbar ? (
          headerToolbar(columnSettings, heading)
        ) : (
          // Title, search and create button share a line once the list is wide enough for it.
          <div
            data-list-header
            className={cn(
              "flex flex-wrap items-center justify-between gap-x-3 gap-y-2",
              // The tabs stand on the line above the table; what does not fit beside them goes above.
              filterTabs &&
                "flex-wrap-reverse items-start border-b border-input max-lg:px-3",
            )}
          >
            {inTopBar ? (
              <PhoneTopBar count={phoneLabel}>{actions}</PhoneTopBar>
            ) : (
              heading
            )}
            <div
              className={cn(
                "ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-3 list-line:order-2",
                inTopBar && "hidden",
                section && "lg:gap-0",
                filterTabs && "lg:mb-1",
                section &&
                  actions &&
                  "lg:[&>[role=group]>:last-child]:rounded-r-none lg:[&>div:last-child]:-ml-px lg:[&>div:last-child>button]:rounded-l-none",
              )}
            >
              {inTopBar ? null : actions}
              {typeof toolbar !== "function" ? (
                <DataTableColumnMenu
                  table={table}
                  pageSize={pageSizeSetting}
                  columnsOnMobile={!mobileCard}
                />
              ) : null}
            </div>
            {toolbar ? (
              <div className="basis-full list-line:contents">
                {typeof toolbar === "function"
                  ? toolbar(columnSettings)
                  : toolbar}
              </div>
            ) : null}
          </div>
        )}
        {headerToolbar && toolbar ? (
          <div className="mt-2">
            {typeof toolbar === "function" ? toolbar(columnSettings) : toolbar}
          </div>
        ) : null}
      </div>

      {mobileCard ? (
        <div
          className={cn(
            "lg:hidden",
            // Inside a detail the detail itself scrolls.
            !section && "min-h-0 flex-1 overflow-auto",
          )}
        >
          {isLoading || errorMessage || data.length === 0 ? (
            <div className="px-3 py-14 text-center text-sm text-muted-foreground">
              {isLoading ? (
                "불러오는 중입니다."
              ) : errorMessage ? (
                errorMessage
              ) : (
                <EmptyListState
                  message={emptyMessage}
                  filteredMessage={filteredEmptyMessage}
                  hasAppliedFilters={hasAppliedFilters}
                  action={emptyAction}
                />
              )}
            </div>
          ) : (
            <ul>
              {table.getRowModel().rows.map((row) => (
                <li key={row.id} className="border-b border-border-subtle">
                  {mobileMore ? (
                    <>
                      <button
                        type="button"
                        aria-expanded={openRows.has(row.id)}
                        className="flex w-full gap-2 px-3 py-2.5 text-left hover:bg-panel focus-visible:-outline-offset-2"
                        onClick={() => toggleRow(row.id)}
                      >
                        {renderMobileLine(row)}
                        <ChevronDown
                          aria-hidden="true"
                          className={cn(
                            "mt-0.5 size-5 shrink-0 text-muted-foreground",
                            openRows.has(row.id) && "rotate-180",
                          )}
                          strokeWidth={1.8}
                        />
                      </button>
                      {openRows.has(row.id) ? (
                        <div className="pr-3 pb-3 pl-10.5">
                          {mobileMore(row.original)}
                        </div>
                      ) : null}
                    </>
                  ) : onRowClick ? (
                    <button
                      type="button"
                      className="flex w-full gap-2 px-3 py-2.5 text-left hover:bg-panel focus-visible:-outline-offset-2"
                      onClick={() => onRowClick(row.original)}
                    >
                      {renderMobileLine(row)}
                    </button>
                  ) : (
                    <div className="flex gap-2 px-3 py-2.5">
                      {renderMobileLine(row)}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <div
        ref={tableBodyRef}
        className={cn(
          "table-scroll min-h-0 flex-1 overflow-auto bg-white",
          mobileCard && "max-lg:hidden",
          // As high as its rows, so the scrollbar is right below them.
          section && "lg:mx-(--pane-x) lg:flex-initial",
        )}
      >
        <table
          className="w-full table-fixed border-separate border-spacing-0 text-left text-[0.9375rem] tabular-nums [--section-edge:8px] lg:text-sm lg:[--section-edge:-8px]"
          style={{
            minWidth: `calc(${table.getCenterTotalSize()}px + ${edge})`,
          }}
        >
          <colgroup>
            {table.getVisibleLeafColumns().map((column, index) => (
              <col
                key={column.id}
                style={{
                  width:
                    index === 0
                      ? `calc(${column.getSize()}px + ${edge})`
                      : `${column.getSize()}px`,
                }}
              />
            ))}
            <col />
          </colgroup>
          <thead className="sticky top-0 z-1 bg-white text-muted-foreground">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const meta = header.column.columnDef.meta;
                  const sorted = header.column.getIsSorted();
                  const resizing = header.column.getIsResizing();
                  return (
                    <th
                      key={header.id}
                      data-column-id={header.column.id}
                      className={[
                        "relative h-7.5 border-b border-border-subtle px-2 text-meta font-normal whitespace-nowrap",
                        pageList && "first:pl-4",
                        section &&
                          "first:pr-0 first:pl-3 lg:first:pr-2 lg:first:pl-0",
                        alignClass(meta?.align),
                        meta?.headerClassName,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <span className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap">
                        <button
                          className="inline-flex w-max max-w-none items-center gap-1 whitespace-nowrap"
                          data-column-content={header.column.id}
                          type="button"
                          disabled={!header.column.getCanSort()}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          {sorted === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5" />
                          ) : sorted === "desc" ? (
                            <ArrowDown className="h-3.5 w-3.5" />
                          ) : null}
                        </button>
                      </span>
                      {header.column.getCanResize() ? (
                        <button
                          className={`group absolute top-0 right-0 h-full w-2 cursor-col-resize touch-none ${
                            resizing ? "bg-primary/10" : ""
                          }`}
                          type="button"
                          aria-label="열 너비 조절"
                          onDoubleClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            fitColumnToContent(
                              tableBodyRef.current,
                              table,
                              header.column,
                            );
                          }}
                          onMouseDown={header.getResizeHandler()}
                          onTouchStart={(event) =>
                            handleResizeTouchStart(event, header)
                          }
                        >
                          <span
                            className={`absolute top-1/2 right-0 h-3.5 -translate-y-1/2 ${
                              resizing
                                ? "w-0.5 bg-primary"
                                : "w-px bg-border-strong group-hover:w-0.5 group-hover:bg-foreground-subtle"
                            }`}
                          />
                        </button>
                      ) : null}
                    </th>
                  );
                })}
                <th className="border-b border-border-subtle" />
              </tr>
            ))}
          </thead>
          <tbody>
            {isLoading ? (
              <StateRow colSpan={table.getVisibleLeafColumns().length + 1}>
                불러오는 중입니다.
              </StateRow>
            ) : errorMessage ? (
              <StateRow colSpan={table.getVisibleLeafColumns().length + 1}>
                {errorMessage}
              </StateRow>
            ) : table.getRowModel().rows.length === 0 ? (
              <StateRow colSpan={table.getVisibleLeafColumns().length + 1}>
                <EmptyListState
                  message={emptyMessage}
                  filteredMessage={filteredEmptyMessage}
                  hasAppliedFilters={hasAppliedFilters}
                  action={emptyAction}
                />
              </StateRow>
            ) : (
              table
                .getRowModel()
                .rows.map((row) => (
                  <DataTableRow
                    key={row.id}
                    row={row}
                    selected={selectedRowId === row.id}
                    firstCellClassName={
                      pageList
                        ? "first:pl-4"
                        : section
                          ? "first:pr-1 first:pl-3 lg:first:pr-2 lg:first:pl-0"
                          : ""
                    }
                    onClick={onRowClick ? selectRow : undefined}
                  />
                ))
            )}
          </tbody>
        </table>
      </div>

      {hasPagination ? (
        <div
          className={cn(
            "flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border-subtle px-3 py-2.5",
            pageList && "border-border max-lg:py-2 lg:py-1",
          )}
        >
          <PaginationControls
            nextLabel="다음"
            pageCount={totalPages}
            pageIndex={pageIndex}
            previousLabel="이전"
            onPageChange={onPageChange}
          />
        </div>
      ) : null}
    </section>
  );
}

function DataTableRow<TData>({
  row,
  selected,
  firstCellClassName,
  onClick,
}: {
  row: Row<TData>;
  selected: boolean;
  firstCellClassName: string;
  onClick?: (row: Row<TData>) => void;
}) {
  return (
    <tr
      data-selected={selected || undefined}
      className={`${selected ? "bg-accent" : "hover:bg-panel"} ${
        onClick ? "cursor-pointer" : ""
      }`}
      onClick={() => onClick?.(row)}
    >
      {row.getVisibleCells().map((cell) => {
        const meta = cell.column.columnDef.meta;
        return (
          <td
            key={cell.id}
            data-column-id={cell.column.id}
            className={[
              "h-9 min-w-0 overflow-hidden border-b border-border-subtle px-2 py-1 max-lg:h-11",
              firstCellClassName,
              alignClass(meta?.align),
              meta?.cellClassName,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap">
              <span
                className="inline-block w-max max-w-none align-top"
                data-column-content={cell.column.id}
              >
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </span>
            </span>
          </td>
        );
      })}
      <td className="border-b border-border-subtle" />
    </tr>
  );
}

/** Whether part of the row is under the sticky header or below the visible rows. */
function isRowHidden(row: Element) {
  const table = row.closest("table");
  const view = table?.parentElement?.getBoundingClientRect();
  if (!table || !view) return false;
  const { top, bottom } = row.getBoundingClientRect();
  return (
    top < view.top + (table.tHead?.offsetHeight ?? 0) || bottom > view.bottom
  );
}

function StateRow({
  children,
  colSpan,
}: {
  children: ReactNode;
  colSpan: number;
}) {
  return (
    <tr>
      <td
        className="py-14 text-center text-sm text-muted-foreground"
        colSpan={colSpan}
      >
        {/* Phones scroll the table sideways: keep the message centred in the visible part. */}
        <div className="max-lg:sticky max-lg:left-0 max-lg:w-[min(100%,calc(100vw-3rem))]">
          {children}
        </div>
      </td>
    </tr>
  );
}

function alignClass(align?: "left" | "center" | "right") {
  if (align === "right") {
    return "text-right";
  }
  if (align === "center") {
    return "text-center";
  }
  return "";
}
