import type { OrchidGroup } from "@/entities/farm/types";

export type FarmPlacementSelection = {
  bedZoneId: number;
  startCell: number;
  endCell: number;
  startPosition: number;
  endPosition: number;
  label: string;
};

/** Cells that the work in progress uses, as shown while picking a place. */
export type FarmPlacementReference = {
  /**
   * - `SOURCE`: emptied by this work, so a result can go there.
   * - `SOURCE_REMAINING`: the part of a source that stays, as only some of it is worked.
   * - `SAVED_RESULT`: a result of an earlier run of the same work.
   */
  kind:
    | "SOURCE"
    | "SOURCE_REMAINING"
    | "RESULT"
    | "OTHER_VARIETY_SOURCE"
    | "OTHER_VARIETY_RESULT"
    | "SAVED_RESULT";
  bedZoneId: number;
  startCell: number;
  endCell: number;
  /** Null when every result is of the one variety that the window names. */
  varietyName: string | null;
  quantity: number;
  /** What the form calls the result: `결과 2`, `이동 대상 1`. Without a number on a source. */
  resultName?: string;
};

export type PlacementNotice = {
  blocked: boolean;
  /** What is in the picked cells. */
  place: string;
  /** What to do about it. */
  action: string;
};

export function formatCells(startCell: number, endCell: number) {
  return startCell === endCell ? `${startCell}칸` : `${startCell}–${endCell}칸`;
}

export function formatGroupName(
  varietyName: string | null,
  quantity: number,
): string {
  return [varietyName, `${quantity.toLocaleString()}분`]
    .filter(Boolean)
    .join(" ");
}

export function blocksPlacement({ kind }: FarmPlacementReference) {
  return kind !== "SOURCE";
}

/** Held by this work: changing what the block names makes the cells free. */
export function isHeldByWork(reference: FarmPlacementReference) {
  return blocksPlacement(reference) && reference.kind !== "SAVED_RESULT";
}

/** The two parts of a block's label: what it is to this work, then the orchid group. */
export function referenceLabel({
  kind,
  quantity,
  resultName = "",
  varietyName,
}: FarmPlacementReference): { title: string; detail: string } {
  const detail = formatGroupName(varietyName, quantity);
  const quantityOnly = formatGroupName(null, quantity);
  switch (kind) {
    case "SOURCE":
      return { title: "원본", detail };
    case "SOURCE_REMAINING":
      return { title: "남는 원본", detail };
    case "RESULT":
      return { title: resultName, detail };
    case "OTHER_VARIETY_SOURCE":
      return { title: `${varietyName} 원본`, detail: quantityOnly };
    case "OTHER_VARIETY_RESULT":
      return { title: `${varietyName} ${resultName}`, detail: quantityOnly };
    case "SAVED_RESULT":
      return { title: "저장한 결과", detail };
  }
}

/**
 * Why the picked cells cannot be used and how to free them, or that they are the source.
 * Null when the cells are simply empty.
 */
export function describePlacement({
  freeOrchidGroupIds,
  orchidGroups,
  range,
  references,
}: {
  /** Groups that this work moves away: only `references` speak for their cells. */
  freeOrchidGroupIds: Set<number>;
  /** Of the picked zone, as are `references`. */
  orchidGroups: OrchidGroup[];
  range: { startCell: number; endCell: number };
  references: FarmPlacementReference[];
}): PlacementNotice | null {
  const covers = (item: { startCell: number; endCell: number }, cell: number) =>
    item.startCell <= cell && cell <= item.endCell;
  const groups = orchidGroups.flatMap((group) =>
    group.startPosition == null ||
    group.endPosition == null ||
    freeOrchidGroupIds.has(group.id)
      ? []
      : [
          {
            group,
            startCell: Math.floor(group.startPosition) + 1,
            endCell: Math.ceil(group.endPosition),
          },
        ],
  );

  const blockingGroups = new Set<(typeof groups)[number]>();
  const blockingReferences = new Set<FarmPlacementReference>();
  let source: FarmPlacementReference | undefined;
  for (let cell = range.startCell; cell <= range.endCell; cell += 1) {
    const inCell = references.filter((item) => covers(item, cell));
    const reference = inCell.findLast(blocksPlacement);
    const group = groups.find((item) => covers(item, cell));
    if (reference) blockingReferences.add(reference);
    else if (group) blockingGroups.add(group);
    else source ??= inCell[0];
  }

  // What cannot be changed here comes first: changing the others would not be enough.
  const blocking = [
    ...[...blockingGroups].map(({ group, startCell, endCell }) => ({
      place: `${formatCells(startCell, endCell)}은 ${formatGroupName(group.varietyName, group.quantity)}이 이미 있는 자리입니다.`,
      action: "여기서는 비울 수 없으니 다른 칸을 고르세요.",
    })),
    ...[...blockingReferences]
      .sort(
        (left, right) =>
          Number(isHeldByWork(left)) - Number(isHeldByWork(right)),
      )
      .map(describeReference),
  ];
  if (blocking.length > 0) {
    const [first, ...others] = blocking;
    return {
      blocked: true,
      place:
        others.length > 0
          ? `${first.place} 다른 ${others.length}곳과도 겹칩니다.`
          : first.place,
      action: first.action,
    };
  }
  return source ? { blocked: false, ...describeReference(source) } : null;
}

function describeReference(reference: FarmPlacementReference) {
  const cells = `${formatCells(reference.startCell, reference.endCell)}은`;
  const { title, detail } = referenceLabel(reference);
  switch (reference.kind) {
    case "SOURCE":
      return {
        place: `${cells} 이 작업의 원본 자리입니다.`,
        action: "작업하면 비는 자리라 놓을 수 있습니다.",
      };
    case "SOURCE_REMAINING":
      return {
        place: `${cells} 작업한 뒤에도 원본(${detail})이 남는 자리입니다.`,
        action: "작업 수량이나 원본에서 비울 자리를 바꾸면 놓을 수 있습니다.",
      };
    case "RESULT":
    case "OTHER_VARIETY_RESULT":
      return {
        place: `${cells} ${title}(${detail}) 자리입니다.`,
        action: `${title}의 배치 칸을 바꾸면 놓을 수 있습니다.`,
      };
    case "OTHER_VARIETY_SOURCE":
      return {
        place: `${cells} ${reference.varietyName}의 원본(${detail}) 자리입니다.`,
        // Only places that were picked count, not those filled in by default.
        action: `${reference.varietyName} ${reference.resultName}의 배치 칸을 모두 직접 고르면 놓을 수 있습니다.`,
      };
    case "SAVED_RESULT":
      return {
        place: `${cells} 먼저 저장한 결과(${detail}) 자리입니다.`,
        action: "이미 저장되어 이 창에서는 바꿀 수 없습니다.",
      };
  }
}
