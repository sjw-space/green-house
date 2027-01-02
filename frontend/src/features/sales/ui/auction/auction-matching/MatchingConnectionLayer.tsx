import type { Ref } from "react";
import type { VisibleConnection } from "./connectionGeometry";

export function MatchingConnectionLayer({
  layerRef,
  positions,
}: {
  layerRef: Ref<SVGSVGElement>;
  positions: VisibleConnection[];
}) {
  return (
    <svg
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none h-full w-full overflow-hidden border-x border-border"
    >
      {positions.map(({ key, from, to, right, selected, draft, boundary }) => {
        const color = draft ? "var(--info)" : "var(--primary)";
        const middle = (right + 4) / 2;
        return (
          <g
            key={key}
            opacity={selected || draft ? 1 : 0.24}
            data-connection={draft ? "draft" : "saved"}
            data-boundary={boundary}
          >
            <path
              d={`M 4 ${from} C ${middle} ${from}, ${middle} ${to}, ${right} ${to}`}
              fill="none"
              stroke={color}
              strokeWidth={selected ? 2 : 1.5}
              strokeDasharray={draft ? "5 4" : undefined}
            />
            <circle cx={4} cy={from} r={3} fill={color} />
            <circle cx={right} cy={to} r={3} fill={color} />
          </g>
        );
      })}
    </svg>
  );
}
