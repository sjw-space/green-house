"use client";

import Link from "next/link";
import type { Route } from "next";
import { ExternalLink, X } from "lucide-react";
import type { AuctionLot } from "@/entities/farm/types";
import { salesHref } from "@/shared/config/routes";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { MOBILE_DETAIL_LINK } from "@/shared/lib/mobileDetailLink";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { buttonVariants } from "@/shared/ui/primitives/button";
import { auctionResultGroupKey } from "../../lib/auctionResultGroupKey";
import { sheetRowsLabel } from "../../lib/auctionSheet";
import {
  useAuctionLotPapers,
  type AuctionTimelineRow,
} from "./useAuctionLotPapers";
import { AuctionPaperPanel, type AuctionPaper } from "./AuctionPaperPanel";
import { PanelButton } from "../slips/PhotoPager";
import { MobileAuctionPaper } from "../mobile/MobileAuctionPaper";

type LotPaper = {
  paper: AuctionPaper;
  title: string;
  detail: string;
  rows?: string;
  /** The same auction on the results screen. */
  href?: string;
};

/** What the opened timeline row shows; null when it has no photo (any more). */
export function useAuctionLotPaper(
  lot: AuctionLot | null,
  row: AuctionTimelineRow | null,
): LotPaper | null {
  const { slipId, slipPhoto, auctionHouseId, attempts } = useAuctionLotPapers(
    lot?.id ?? null,
  );
  if (!lot || row == null) return null;
  if (row === "slip")
    return slipId != null && slipPhoto
      ? {
          paper: { kind: "slip", slipId },
          title: `전표 #${slipId}`,
          detail: `${formatShortDate(lot.shipmentDate)} · ${lot.auctionMarket}`,
        }
      : null;
  const attempt = lot.attempts.find(({ id }) => id === row);
  const papers = attempts.get(row);
  if (!attempt || !papers?.sheets.length) return null;
  const resultId = papers.lines.find((line) => line.resultId != null)?.resultId;
  return {
    paper: { kind: "sheet", sheets: papers.sheets },
    title: "결과지",
    detail: `${formatShortDate(attempt.auctionDate)} · ${lot.auctionMarket}`,
    rows:
      sheetRowsLabel(papers.lines.map(({ position }) => position)) ||
      (papers.lines.length ? "직접 추가한 줄" : "이 품목의 줄 없음"),
    href: salesHref("auction-results", {
      group: auctionResultGroupKey({
        auctionDate: attempt.auctionDate,
        auctionHouseId,
      }),
      ...(resultId == null ? {} : { row: resultId }),
      ...MOBILE_DETAIL_LINK,
    }),
  };
}

/** The photo a timeline row opened: over the lot list, or a screen of its own on phones. */
export function AuctionLotPaper({
  shown: { paper, title, detail, rows, href },
  onClose,
  onRestoreFocus,
}: {
  shown: LotPaper;
  onClose: () => void;
  onRestoreFocus: () => void;
}) {
  const mobile = useMobileLayout();
  if (mobile == null) return null;
  const resultLink = href && (
    <Link
      href={href as Route}
      aria-label="경매 결과 화면에서 보기"
      title="경매 결과 화면에서 보기"
      className={buttonVariants({
        variant: mobile ? "ghost" : "outline",
        size: "icon-sm",
        className: "max-lg:size-10",
      })}
    >
      <ExternalLink aria-hidden="true" className="size-4 max-lg:size-5" />
    </Link>
  );

  if (mobile)
    return (
      <MobileAuctionPaper
        paper={paper}
        title={title}
        detail={detail}
        rows={rows}
        back="출하 품목"
        action={resultLink}
        onClose={onClose}
        onRestoreFocus={onRestoreFocus}
      />
    );

  return (
    <AuctionPaperPanel
      label={`${title} 사진`}
      paper={paper}
      empty="결과지 사진이 없습니다."
      heading={
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <h2 className="text-base font-bold">{title}</h2>
          <span className="text-xs text-muted-foreground">{detail}</span>
          {rows && (
            <span className="text-xs font-semibold text-primary-strong tabular-nums">
              {rows}
            </span>
          )}
        </div>
      }
      actions={
        <>
          {resultLink}
          <PanelButton
            label="목록으로"
            onClick={() => {
              onClose();
              onRestoreFocus();
            }}
          >
            <X aria-hidden="true" className="size-4" />
          </PanelButton>
        </>
      }
      zoomCaption={rows}
      className="absolute inset-0 border-r border-border"
    />
  );
}
