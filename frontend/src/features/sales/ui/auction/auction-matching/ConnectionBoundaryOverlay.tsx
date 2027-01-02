import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";
import type { BoundaryTarget, ConnectionBoundary } from "./connectionGeometry";
import { formatAmount } from "./matchingPaneStyles";

export function ConnectionBoundaryOverlay({
  boundaries,
  onJump,
}: {
  boundaries: ConnectionBoundary[];
  onJump: (boundary: ConnectionBoundary) => void;
}) {
  return (["ABOVE", "BELOW"] as const).map((direction) => {
    const edge = boundaries.filter(
      (boundary) => boundary.direction === direction,
    );
    const first = edge[0];
    if (!first) return null;
    const above = direction === "ABOVE";
    return (
      <div
        key={direction}
        className="absolute left-0 z-20 flex"
        style={{
          top: first.top,
          height: first.height,
          right: first.scrollbarWidth,
        }}
      >
        {edge.map((boundary) => {
          const location =
            boundary.kind === "batch"
              ? above
                ? "이전 목록에"
                : "다음 목록에"
              : boundary.kind === "collapsed"
                ? "접힌 묶음에"
                : above
                  ? "위에"
                  : "아래에";
          return (
            <BoundaryButton
              key={boundary.source}
              location={location}
              source={boundary.source}
              side={boundary.side}
              count={boundary.count}
              arrow={above ? ArrowUp : ArrowDown}
              onClick={() => onJump(boundary)}
            />
          );
        })}
      </div>
    );
  });
}

export function CollapsedGroupNotice({
  side,
  connectedIds,
  selectedIds,
  columns,
  onJump,
}: {
  side: ConnectionBoundary["side"];
  /** Of the table it is a row of. */
  columns: number;
  connectedIds: number[];
  selectedIds: number[];
  onJump: (target: BoundaryTarget) => void;
}) {
  const notices = [
    { source: "connection" as const, ids: connectedIds },
    { source: "selection" as const, ids: selectedIds },
  ].filter(({ ids }) => ids.length > 0);
  if (notices.length === 0) return null;
  return (
    <tr data-collapsed-notice>
      <td colSpan={columns} className="p-0">
        <div className="flex h-8">
          {notices.map(({ source, ids }) => (
            <BoundaryButton
              key={source}
              location="접힌 묶음에"
              source={source}
              side={side}
              count={ids.length}
              onClick={() => onJump({ source, side, targetId: ids[0] })}
            />
          ))}
        </div>
      </td>
    </tr>
  );
}

function BoundaryButton({
  location,
  source,
  side,
  count,
  arrow: Arrow,
  onClick,
}: Pick<ConnectionBoundary, "source" | "side" | "count"> & {
  location: string;
  arrow?: LucideIcon;
  onClick: () => void;
}) {
  const selected = source === "selection";
  const target = side === "lot" ? "출하 품목" : "결과";
  const label = `${location} ${selected ? "선택한" : "연결된"} ${target} ${formatAmount(count)}건`;
  return (
    <button
      type="button"
      title={label}
      className={`flex min-w-0 flex-1 items-center justify-between gap-2 overflow-hidden border-y pr-3 text-left text-meta font-semibold focus-visible:ring-2 focus-visible:ring-inset ${Arrow ? "pl-3" : "pl-8"} ${selected ? "border-[#b5cce6] bg-info-soft text-info hover:bg-[#dbe8f7] focus-visible:ring-info" : "border-[#a9cfb4] bg-success-soft text-primary-strong hover:bg-[#d9efdb] focus-visible:ring-primary"}`}
      onClick={onClick}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        {Arrow && <Arrow size={14} aria-hidden="true" className="shrink-0" />}
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0">이동</span>
    </button>
  );
}
