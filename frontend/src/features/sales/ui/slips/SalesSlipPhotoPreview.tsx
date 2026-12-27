"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SalesSlipPhotoViewer } from "./SalesSlipPhotoViewer";
import { getSalesSlipPhoto, getSalesSlipPhotoInfo } from "../../api/salesApi";

import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";

export type SalesSlipItemView = "items" | "photo";

/**
 * 전표 품목 영역의 [품목 | 사진] 전환.
 * 사진은 품목 표 자리에 표시해 상세 패널 높이를 늘리지 않는다.
 */
export function useSalesSlipItemView(salesSlipId: number) {
  const [view, setView] = useState<SalesSlipItemView>("items");
  const info = useQuery({
    queryKey: salesQueryKeys.slips.photoInfo(salesSlipId),
    queryFn: () => getSalesSlipPhotoInfo(salesSlipId),
  });
  const hasPhoto = info.data != null;
  const showingPhoto = hasPhoto && view === "photo";
  const photo = useQuery({
    queryKey: salesQueryKeys.slips.photo(salesSlipId),
    queryFn: ({ signal }) => getSalesSlipPhoto(salesSlipId, signal),
    enabled: showingPhoto,
  });

  const toggle = hasPhoto ? (
    <SalesSlipItemViewToggle value={view} onChange={setView} />
  ) : null;

  const infoError = info.isError ? (
    <p
      role="alert"
      className="border-b border-border-subtle px-3 py-2 text-sm text-[#9b341e]"
    >
      첨부 사진을 확인하지 못했습니다.{" "}
      <button
        type="button"
        className="underline"
        onClick={() => void info.refetch()}
      >
        다시 조회
      </button>
    </p>
  ) : null;

  const photoPanel = showingPhoto ? (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-md border border-border bg-white shadow-sm">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-3 py-2">
        <h2 className="flex h-8 items-center text-base font-bold text-foreground">
          전표 사진
        </h2>
        <div className="ml-auto">{toggle}</div>
      </div>
      <div className="min-h-0 flex-1 p-2 [&>button]:h-full">
        {photo.isPending ? (
          <p role="status" className="py-10 text-center text-sm">
            사진을 불러오는 중입니다.
          </p>
        ) : photo.isError ? (
          <p role="alert" className="py-10 text-center text-sm">
            사진을 불러오지 못했습니다.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => void photo.refetch()}
            >
              다시 조회
            </button>
          </p>
        ) : photo.data ? (
          <SalesSlipPhotoViewer
            src={`data:${photo.data.contentType};base64,${photo.data.contentBase64}`}
            width={900}
            height={1200}
            alt="전표에 첨부된 사진"
            title={`전표 #${salesSlipId} 사진`}
            back="전표 상세"
            className="h-full w-full object-contain"
          />
        ) : null}
      </div>
    </section>
  ) : null;

  return { toggle, infoError, photoPanel, showingPhoto };
}

function SalesSlipItemViewToggle({
  value,
  onChange,
}: {
  value: SalesSlipItemView;
  onChange: (value: SalesSlipItemView) => void;
}) {
  return (
    <SegmentedControl
      label="품목 영역 보기"
      value={value}
      onChange={onChange}
      options={[
        { value: "items", label: "품목" },
        { value: "photo", label: "사진" },
      ]}
    />
  );
}
