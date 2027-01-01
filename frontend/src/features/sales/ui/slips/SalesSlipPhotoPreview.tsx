"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SalesSlip } from "@/entities/farm/types";
import {
  SegmentedControl,
  type SegmentedOption,
} from "@/shared/ui/SegmentedControl";
import { SalesSlipCorrectionHistory } from "./SalesSlipCorrectionHistory";
import { SalesSlipPhotoViewer } from "./SalesSlipPhotoViewer";
import { getSalesSlipPhoto, getSalesSlipPhotoInfo } from "../../api/salesApi";

import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";

export type SalesSlipItemView = "items" | "photo" | "history";

/**
 * 전표에 첨부된 사진. 사진이 있는지는 바로, 사진 자체는 `shown`일 때만 읽는다.
 * 전표 없는 출하처럼 전표 번호가 없으면(`null`) 읽지 않는다.
 */
export function useSalesSlipPhoto(salesSlipId: number | null, shown: boolean) {
  const info = useQuery({
    queryKey: salesQueryKeys.slips.photoInfo(salesSlipId ?? 0),
    queryFn: () => getSalesSlipPhotoInfo(salesSlipId!),
    enabled: salesSlipId != null,
  });
  const hasPhoto = info.data != null;
  const photo = useQuery({
    queryKey: salesQueryKeys.slips.photo(salesSlipId ?? 0),
    queryFn: ({ signal }) => getSalesSlipPhoto(salesSlipId!, signal),
    enabled: hasPhoto && shown,
  });
  return { info, hasPhoto, photo };
}

/**
 * 전표 품목 영역의 [품목 | 사진 | 정정 이력] 전환. 볼 것이 품목뿐이면 전환 버튼을 두지 않는다.
 * 사진과 이력은 품목 표 자리에 표시해 상세 패널 높이를 늘리지 않는다.
 */
export function useSalesSlipItemView({
  id: salesSlipId,
  salesType,
  correctionCount,
}: Pick<SalesSlip, "id" | "salesType" | "correctionCount">) {
  const [view, setView] = useState<SalesSlipItemView>("items");
  const { info, hasPhoto, photo } = useSalesSlipPhoto(
    salesSlipId,
    view === "photo",
  );
  const showingPhoto = hasPhoto && view === "photo";
  const showingHistory = correctionCount > 0 && view === "history";

  const options: SegmentedOption<SalesSlipItemView>[] = [
    { value: "items", label: "품목" },
  ];
  if (hasPhoto) options.push({ value: "photo", label: "사진" });
  if (correctionCount > 0)
    options.push({
      value: "history",
      label: "정정 이력",
      count: correctionCount,
    });
  const toggle =
    options.length > 1 ? (
      <SegmentedControl
        label="품목 영역 보기"
        value={showingPhoto || showingHistory ? view : "items"}
        onChange={setView}
        options={options}
      />
    ) : null;

  const infoError = info.isError ? (
    <p
      role="alert"
      data-detail-head
      className="px-(--pane-x) py-2 text-sm text-destructive max-lg:border-b max-lg:border-border-subtle"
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

  const panel = showingHistory ? (
    <ItemViewPanel title="정정 이력" toggle={toggle}>
      <SalesSlipCorrectionHistory
        salesSlipId={salesSlipId}
        salesType={salesType}
      />
    </ItemViewPanel>
  ) : showingPhoto ? (
    <ItemViewPanel title="전표 사진" toggle={toggle}>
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
    </ItemViewPanel>
  ) : null;

  return { toggle, infoError, panel };
}

function ItemViewPanel({
  title,
  toggle,
  children,
}: {
  title: string;
  toggle: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-md border border-border bg-white lg:rounded-none lg:border-0">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-3 py-2 max-lg:border-b max-lg:border-border-subtle lg:px-(--pane-x) lg:py-1.5">
        <h2 className="flex h-8 items-center text-base font-semibold text-foreground lg:text-sm">
          {title}
        </h2>
        <div className="ml-auto">{toggle}</div>
      </div>
      {children}
    </section>
  );
}
