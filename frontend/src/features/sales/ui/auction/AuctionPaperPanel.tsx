"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { Expand } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";
import type { AuctionSheetRef } from "../../lib/auctionSheet";
import { auctionSheetPageQueryOptions } from "../../model/salesQueryOptions";
import { useSalesSlipPhoto } from "../slips/SalesSlipPhotoPreview";
import { PanelButton, PhotoPager } from "../slips/PhotoPager";
import { PhotoZoomDialog } from "../slips/PhotoZoomDialog";

/** A photo to check an auction against: the slip the plants left on, or the result sheet. */
export type AuctionPaper =
  | { kind: "slip"; slipId: number }
  | { kind: "sheet"; sheets: AuctionSheetRef[] };

type Photo = { src: string; alt: string; width: number; height: number };

const paperKey = (paper: AuctionPaper | null) =>
  paper && JSON.stringify(paper.kind === "slip" ? paper.slipId : paper.sheets);

/**
 * One photo with its header line. Turning the page or picking another sheet lasts until a
 * different paper is shown.
 */
export function AuctionPaperPanel({
  label,
  heading,
  switcher,
  paper,
  empty,
  actions,
  caption,
  zoomCaption = caption,
  zoomText = false,
  className,
}: {
  label: string;
  /** Left end of the header line. */
  heading?: ReactNode;
  /** Picks another paper: at the left end, and in the large view too. */
  switcher?: ReactNode;
  paper: AuctionPaper | null;
  /** Said when there is no paper to show. */
  empty: string;
  /** Right end of the header line. */
  actions?: ReactNode;
  caption?: ReactNode;
  /** Where to look on the photo, for the large view. */
  zoomCaption?: ReactNode;
  /** Says "크게 보기" instead of showing a picture of it, and "크게" where it is narrow. */
  zoomText?: boolean;
  className?: string;
}) {
  const key = paperKey(paper);
  const [choice, setChoice] = useState<{
    key: string | null;
    sheet: number;
    page?: number;
  }>({ key, sheet: 0 });
  const chosen = choice.key === key ? choice : { key, sheet: 0 };
  const sheets = paper?.kind === "sheet" ? paper.sheets : [];
  const sheet = sheets[chosen.sheet];
  const page = chosen.page ?? sheet?.page ?? 1;
  const sheetPage = useQuery(auctionSheetPageQueryOptions(sheet, page));
  const slipId = paper?.kind === "slip" ? paper.slipId : null;
  const slip = useSalesSlipPhoto(slipId, slipId != null);
  const [zoomed, setZoomed] = useState(false);
  const zoomButton = useRef<HTMLButtonElement>(null);

  const photo: Photo | null =
    slipId != null
      ? slip.photo.data
        ? {
            src: `data:${slip.photo.data.contentType};base64,${slip.photo.data.contentBase64}`,
            alt: `전표 #${slipId} 사진`,
            width: 900,
            height: 1200,
          }
        : null
      : sheet && sheetPage.data?.contentBase64
        ? {
            src: `data:image/png;base64,${sheetPage.data.contentBase64}`,
            alt: `경매 결과지 ${page}쪽 사진`,
            width: sheetPage.data.width ?? 1700,
            height: sheetPage.data.height ?? 2200,
          }
        : null;
  const failed =
    slipId != null
      ? slip.info.isError || slip.photo.isError
      : sheetPage.isError;
  const missing =
    slipId != null
      ? slip.info.isSuccess && !slip.hasPhoto && "첨부된 전표 사진이 없습니다."
      : !sheet && empty;

  const sheetSelect = sheets.length > 1 && (
    <select
      aria-label="결과지 고르기"
      className="h-8 rounded-md border border-input bg-white px-1.5 text-xs max-lg:h-10 max-lg:text-base"
      value={chosen.sheet}
      onChange={(event) =>
        setChoice({ key, sheet: Number(event.target.value) })
      }
    >
      {sheets.map(({ documentId }, index) => (
        <option key={documentId} value={index}>
          결과지 {index + 1}/{sheets.length}
        </option>
      ))}
    </select>
  );
  const pager = sheet && (
    <PhotoPager
      key={sheet.documentId}
      page={page}
      pageCount={sheetPage.data?.pageCount}
      onChange={(next) => setChoice({ ...chosen, page: next })}
    />
  );
  const status = failed ? (
    <p role="alert" className="py-10 text-center text-sm">
      {slipId != null
        ? "전표 사진을 불러오지 못했습니다."
        : sheetPage.error?.message}{" "}
      <button
        type="button"
        className="underline"
        onClick={() =>
          void (
            slipId == null
              ? sheetPage
              : slip.info.isError
                ? slip.info
                : slip.photo
          ).refetch()
        }
      >
        다시 조회
      </button>
    </p>
  ) : missing ? (
    <p className="py-10 text-center text-sm text-muted-foreground">{missing}</p>
  ) : (
    <p role="status" className="py-10 text-center text-sm">
      사진을 불러오는 중입니다.
    </p>
  );

  return (
    <section
      aria-label={label}
      className={cn("flex min-h-0 min-w-0 flex-col bg-white", className)}
    >
      <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border-subtle px-3 py-1.5 empty:hidden">
        {heading}
        {switcher}
        <div className="ml-auto flex items-center gap-1">
          {sheetSelect}
          {pager}
          {zoomText ? (
            <Button
              ref={zoomButton}
              variant="outline"
              className="@max-[28rem]:px-2"
              aria-haspopup="dialog"
              disabled={!photo}
              onClick={() => setZoomed(true)}
            >
              <span>
                크게<span className="@max-[28rem]:sr-only"> 보기</span>
              </span>
            </Button>
          ) : (
            <PanelButton
              ref={zoomButton}
              label="크게 보기"
              aria-haspopup="dialog"
              disabled={!photo}
              onClick={() => setZoomed(true)}
            >
              <Expand aria-hidden="true" className="size-4" />
            </PanelButton>
          )}
          {actions}
        </div>
      </div>
      <div
        key={photo?.src}
        className={cn(
          "min-h-0 flex-1 overflow-auto overscroll-contain bg-panel p-2",
          slipId != null && "overflow-hidden",
        )}
      >
        {photo ? (
          // The header button is the way in from the keyboard; pressing the photo does the same.
          <button
            type="button"
            tabIndex={-1}
            className={cn(
              "block w-full cursor-zoom-in",
              slipId != null && "h-full",
            )}
            onClick={() => setZoomed(true)}
          >
            <Image
              src={photo.src}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              unoptimized
              className={
                slipId != null
                  ? "h-full w-full object-contain"
                  : "h-auto w-full bg-white shadow-sm"
              }
            />
          </button>
        ) : (
          status
        )}
      </div>
      {caption && (
        <p className="shrink-0 border-t border-border-subtle px-3 py-2 text-xs text-foreground-subtle tabular-nums lg:text-meta">
          {caption}
        </p>
      )}
      {zoomed && (
        <PhotoZoomDialog
          src={photo?.src}
          alt={photo?.alt}
          title={
            switcher
              ? "사진 크게 보기"
              : slipId != null
                ? `전표 #${slipId} 사진`
                : "경매 결과지 사진"
          }
          status={status}
          switcher={
            (switcher || sheetSelect) && (
              <div className="flex shrink-0 items-center gap-2">
                {switcher}
                {sheetSelect}
              </div>
            )
          }
          pages={pager}
          caption={zoomCaption}
          onClose={() => setZoomed(false)}
          onReturnFocus={() => zoomButton.current?.focus()}
        />
      )}
    </section>
  );
}
