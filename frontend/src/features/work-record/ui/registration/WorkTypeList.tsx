import type { WorkType } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import { getWorkTypeDefinition } from "../../model/work-types/workTypeDefinition";

const GROUPS = [
  { category: "GENERAL", title: "일반 작업" },
  { category: "STRUCTURE_CHANGE", title: "구조 변경 작업" },
] as const;

/** Every work type beside the form, so that the chosen one stays in sight. */
export function WorkTypeList({
  workTypes,
  selected,
  onSelect,
}: {
  workTypes: WorkType[];
  selected?: WorkType;
  onSelect: (workType: WorkType) => void;
}) {
  return (
    <div
      role="group"
      aria-label="작업 유형"
      className="table-scroll w-42 shrink-0 overflow-y-auto overscroll-contain border-r border-border pb-2 lg:w-46"
    >
      {GROUPS.map(({ category, title }) => {
        const items = workTypes.filter(
          (workType) => getWorkTypeDefinition(workType).category === category,
        );
        return items.length ? (
          <section
            key={category}
            aria-label={title}
            className="not-first:mt-1.5 not-first:border-t not-first:border-border-subtle"
          >
            <h3 className="px-4 pt-2 pb-1 text-meta text-muted-foreground">
              {title}
            </h3>
            {items.map((workType) => {
              const active = workType.id === selected?.id;
              return (
                <button
                  key={workType.id}
                  type="button"
                  aria-pressed={active}
                  className={cn(
                    "flex min-h-9 w-full items-center px-4 py-1 text-left text-sm break-keep focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary max-lg:min-h-12 max-lg:text-base",
                    active ? "bg-accent font-semibold" : "hover:bg-panel",
                  )}
                  onClick={() => onSelect(workType)}
                >
                  {workType.name}
                </button>
              );
            })}
          </section>
        ) : null;
      })}
    </div>
  );
}
