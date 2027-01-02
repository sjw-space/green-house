import {
  countOrchidStatuses,
  ORCHID_STATUS_TEXT_COLORS,
} from "@/entities/farm/orchidBlock";
import type { OrchidGroupStatusCategory } from "@/entities/farm/types";

/** "주의 2 · 이상 1", "정상" when nothing needs a look, "-" when there is nothing. */
export function OrchidStatusCounts({
  groups,
}: {
  groups: Array<{ statusCategory: OrchidGroupStatusCategory }>;
}) {
  const { warning, abnormal } = countOrchidStatuses(groups);
  if (groups.length === 0) return "-";
  if (warning + abnormal === 0) return "정상";
  return (
    <span className="font-semibold">
      {warning > 0 ? (
        <span style={{ color: ORCHID_STATUS_TEXT_COLORS.WARNING }}>
          주의 {warning}
        </span>
      ) : null}
      {warning > 0 && abnormal > 0 ? " · " : null}
      {abnormal > 0 ? (
        <span style={{ color: ORCHID_STATUS_TEXT_COLORS.ABNORMAL }}>
          이상 {abnormal}
        </span>
      ) : null}
    </span>
  );
}
