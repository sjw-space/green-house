/**
 * The first bed to show so that the bed at `index` is in view, in the same steps as the buttons
 * beside the beds: from the first bed of its house, `visibleCount` at a time.
 */
export function bedPageStart(
  bedOrder: { houseId: number }[],
  index: number,
  visibleCount: number,
) {
  const first = bedOrder.findIndex(
    (bed) => bed.houseId === bedOrder[index]?.houseId,
  );
  return first + Math.floor((index - first) / visibleCount) * visibleCount;
}
