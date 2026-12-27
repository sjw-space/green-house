import type { ReactNode } from "react";
import type { RowData } from "@tanstack/react-table";

declare module "@tanstack/react-table" {
  // Declaration merging must repeat the library's type parameter names.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    align?: "left" | "center" | "right";
    headerClassName?: string;
    cellClassName?: string;
    hideable?: boolean;
    reorderable?: boolean;
    resizable?: boolean;
    /**
     * `mobileCard="fields"`: draws this column's line across the whole card for a row; null drops
     * the line, undefined keeps the usual label and value.
     */
    cardLine?: (row: TData) => ReactNode | null | undefined;
  }
}
