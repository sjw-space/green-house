import type { WorkType, WorkTypeCategory } from "@/entities/farm/types";

export type WorkTypeGroups = Record<WorkTypeCategory, WorkType[]>;

/** Splits the server-ordered list by the category the server assigned. */
export function groupWorkTypes(workTypes: WorkType[]): WorkTypeGroups {
  const groups: WorkTypeGroups = {
    GENERAL: [],
    STRUCTURE_CHANGE: [],
    NOT_REGISTERED: [],
  };
  for (const workType of workTypes) groups[workType.category].push(workType);
  return groups;
}

/**
 * Returns the general work type IDs after moving one row up or down, or null
 * when the row cannot move. The server only accepts general IDs here.
 */
export function moveGeneralWorkType(
  workTypes: WorkType[],
  workTypeId: number,
  direction: -1 | 1,
): number[] | null {
  const ids = groupWorkTypes(workTypes).GENERAL.map((item) => item.id);
  const index = ids.indexOf(workTypeId);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= ids.length) return null;
  [ids[index], ids[nextIndex]] = [ids[nextIndex], ids[index]];
  return ids;
}

/** Applies a general-only order to the full list for an optimistic update. */
export function applyGeneralOrder(
  workTypes: WorkType[],
  orderedGeneralIds: number[],
): WorkType[] {
  const byId = new Map(workTypes.map((item) => [item.id, item]));
  const queue = orderedGeneralIds.map((id) => byId.get(id));
  if (queue.some((item) => item === undefined)) return workTypes;
  let cursor = 0;
  return workTypes.map((item) =>
    item.category === "GENERAL" ? (queue[cursor++] as WorkType) : item,
  );
}
