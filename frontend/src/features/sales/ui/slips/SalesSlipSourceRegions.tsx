"use client";

import { useState } from "react";
import type { SalesSlipPhotoInput } from "../../api/types";
import type { PhotoRegionDraft } from "../../lib/photoRegions";
import { SalesSlipPhotoViewer } from "./SalesSlipPhotoViewer";

/** The read-only overlay stays small; the Cropper editor loads on demand. */
export function SalesSlipSourceRegions({
  photo,
  regions,
  onSelect,
  disabled = false,
  current,
  tags = false,
  maxHeight = "400px",
  onOpen,
}: {
  photo: SalesSlipPhotoInput;
  regions: PhotoRegionDraft[];
  onSelect: (id?: string) => void;
  disabled?: boolean;
  /** The region of the document on the screen: the others are drawn thin. */
  current?: string;
  /** The numbers on the regions in a readable size, whatever the size of the photo. */
  tags?: boolean;
  /** A CSS length. */
  maxHeight?: string;
  /** See `SalesSlipPhotoViewer`. */
  onOpen?: () => void;
}) {
  const [ratio, setRatio] = useState(1);
  return (
    <div
      className="relative mx-auto max-w-full overflow-hidden rounded border border-border bg-panel"
      style={{
        width: `min(100%, calc((${maxHeight}) * ${ratio}))`,
        aspectRatio: ratio,
      }}
    >
      <SalesSlipPhotoViewer
        src={`data:${photo.contentType};base64,${photo.contentBase64}`}
        alt="전표 사진 원본"
        width={1000}
        height={Math.round(1000 / ratio)}
        className="h-auto w-full"
        onOpen={onOpen}
        onLoad={(width, height) => setRatio(width / height)}
      />
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        aria-label="원본의 전표 영역"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {regions.map((item, index) => (
          <g key={item.id}>
            <rect
              data-region-id={item.id}
              x={item.region.x}
              y={item.region.y}
              width={item.region.width}
              height={item.region.height}
              vectorEffect="non-scaling-stroke"
              stroke="var(--primary)"
              strokeWidth={current === item.id ? 3.5 : 2}
              fill="var(--primary)"
              fillOpacity={current && current !== item.id ? 0 : 0.07}
              className={
                disabled
                  ? "pointer-events-none"
                  : "pointer-events-auto cursor-pointer"
              }
              onClick={disabled ? undefined : () => onSelect(item.id)}
            />
            {tags ? null : (
              <text
                x={item.region.x + 0.006}
                y={item.region.y + 0.025}
                fontSize=".022"
                fill="var(--primary-strong)"
                paintOrder="stroke"
                stroke="white"
                strokeWidth=".003"
              >
                {index + 1}
              </text>
            )}
          </g>
        ))}
      </svg>
      {tags
        ? regions.map((item, index) => (
            <span
              key={item.id}
              aria-hidden="true"
              className="pointer-events-none absolute size-5 bg-primary text-center text-meta leading-5 font-semibold text-white"
              style={{
                left: `${item.region.x * 100}%`,
                top: `${item.region.y * 100}%`,
              }}
            >
              {index + 1}
            </span>
          ))
        : null}
    </div>
  );
}
