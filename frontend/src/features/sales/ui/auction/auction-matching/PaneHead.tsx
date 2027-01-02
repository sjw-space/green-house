import { Search } from "lucide-react";
import { Input } from "@/shared/ui/primitives/input";

/** The line above one of the two lists. What does not fit in a narrow list gives way first: the counts. */
export function PaneHead({
  title,
  counts,
  shortCounts,
  filterLabel,
  filter,
  onFilter,
  searchLabel,
  placeholder,
  search,
  onSearch,
}: {
  title: string;
  counts: string;
  shortCounts: string;
  filterLabel: string;
  filter: boolean;
  onFilter: (checked: boolean) => void;
  searchLabel: string;
  placeholder: string;
  search: string;
  onSearch: (text: string) => void;
}) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 pr-3 pl-4 whitespace-nowrap">
      <h3 className="text-sm font-semibold" title={counts}>
        {title}
      </h3>
      <span className="truncate text-meta text-muted-foreground tabular-nums @max-[36rem]:hidden">
        {counts}
      </span>
      <span
        className="hidden min-w-0 truncate text-meta text-muted-foreground tabular-nums @max-[36rem]:inline @max-[23.5rem]:hidden"
        title={counts}
      >
        {shortCounts}
      </span>
      <label className="ml-auto flex h-8 shrink-0 cursor-pointer items-center gap-1.5 text-meta">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={filter}
          onChange={(event) => onFilter(event.target.checked)}
        />
        {filterLabel}
      </label>
      <span className="relative w-34 shrink-0 @min-[30rem]:w-56">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          className="h-8 pr-1 pl-7 text-meta"
          aria-label={searchLabel}
          placeholder={placeholder}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </span>
    </div>
  );
}
