"use client";

import dynamic from "next/dynamic";
import type { LeafletFarmMapProps } from "./LeafletFarmMap";

const LeafletFarmMap = dynamic(() => import("./LeafletFarmMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-0 flex-1 items-center justify-center border border-[#cdd9c8] bg-[#95b969] text-sm font-semibold text-white shadow-sm">
      농장 지도를 불러오는 중입니다.
    </div>
  ),
});

export type { FarmMapControls } from "./LeafletFarmMap";

export default function FarmMapCanvas(props: LeafletFarmMapProps) {
  return <LeafletFarmMap {...props} />;
}
