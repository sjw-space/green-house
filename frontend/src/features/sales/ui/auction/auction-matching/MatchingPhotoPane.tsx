import { cn } from "@/shared/lib/cn";
import { formatShortDate } from "@/shared/lib/dateFormat";
import {
  rowForSheet,
  sheetRowsLabel,
  sheetsOf,
  type DatedRow,
} from "../../../lib/auctionSheet";
import { AuctionPaperPanel, type AuctionPaper } from "../AuctionPaperPanel";
import type { MatchingResult } from "./auctionMatchingQueries";
import { formatAmount, pane } from "./matchingPaneStyles";
import type { useMatchingSession } from "./useMatchingSession";

export type PhotoSide = "slip" | "sheet";

type Session = Pick<
  ReturnType<typeof useMatchingSession>,
  | "lotId"
  | "currentLot"
  | "currentShipment"
  | "results"
  | "byLot"
  | "auctionGroups"
  | "resultWindow"
>;

/** The slip or result sheet of what was chosen last, beside the two lists. */
export function MatchingPhotoPane({
  session,
  side,
  onSideChange,
  pressed,
  initialDate,
}: {
  session: Session;
  side: PhotoSide;
  onSideChange: (side: PhotoSide) => void;
  /** The result row pressed or checked last. */
  pressed?: DatedRow<MatchingResult>;
  initialDate: string;
}) {
  const { currentLot: lot, currentShipment: shipment, results } = session;
  const slipId = shipment?.slipId ?? null;
  const listed = session.auctionGroups.flatMap((group) =>
    (group.results ?? []).map((row) => ({
      row,
      date: group.auctionDate ?? "",
    })),
  );
  const linkedIds = new Set(
    session.byLot.get(session.lotId ?? 0)?.map(({ resultId }) => resultId),
  );
  const linked = listed.filter(({ row }) => linkedIds.has(row.resultId));
  const current = rowForSheet({
    pressed,
    picked: results,
    linked,
    listed,
    from: shipment?.shipmentDate ?? initialDate,
  });
  const lotLoading = session.lotId != null && !lot;
  // A shipment without a slip has only the sheet to show.
  const showSlip = side === "slip" && (lotLoading || slipId != null);
  const paper: AuctionPaper | null = showSlip
    ? slipId == null
      ? null
      : { kind: "slip", slipId }
    : current
      ? { kind: "sheet", sheets: sheetsOf([current.row]) }
      : null;

  const documentId = current?.row.sheet?.documentId;
  const rowsOf = (rows: DatedRow<MatchingResult>[]) =>
    sheetRowsLabel(
      rows.map(({ row }) => row.sheet),
      documentId,
    );
  const pickedRows = rowsOf(results);
  const linkedRows = rowsOf(linked);
  const pressedRows = pressed && rowsOf([pressed]);
  const caption = showSlip
    ? lot &&
      `고른 품목 ${[lot.variety, lot.grade, `출하 ${formatAmount(lot.shipped)}분`].filter(Boolean).join(" · ")}`
    : pickedRows
      ? `고른 줄 ${pickedRows}`
      : pressedRows
        ? `누른 줄 ${pressedRows}`
        : linkedRows && `연결된 줄 ${linkedRows}`;

  return (
    <AuctionPaperPanel
      label="사진"
      paper={paper}
      empty={
        lotLoading || session.resultWindow.navigation.pending
          ? "불러오는 중입니다."
          : "받은 결과지 사진이 없습니다."
      }
      heading={
        <div role="group" aria-label="볼 사진" className="flex gap-4">
          <SideButton
            current={showSlip}
            disabled={slipId == null}
            onClick={() => onSideChange("slip")}
          >
            {slipId == null ? (lot ? "전표 없음" : "전표") : `전표 #${slipId}`}
          </SideButton>
          <SideButton
            current={!showSlip}
            disabled={!current}
            onClick={() => onSideChange("sheet")}
          >
            {current ? `결과지 ${formatShortDate(current.date)}` : "결과지"}
          </SideButton>
        </div>
      }
      caption={caption || undefined}
      className={cn(pane, "col-start-4 row-start-1 ml-2.5 overflow-hidden")}
    />
  );
}

function SideButton({
  current,
  ...props
}: React.ComponentProps<"button"> & { current: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={current}
      className={cn(
        "h-9 border-b-2 text-sm font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-primary disabled:font-medium disabled:opacity-60",
        current
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
      {...props}
    />
  );
}
