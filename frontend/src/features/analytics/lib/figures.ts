import type { SalesPerformanceTotal, VarietyStats } from "../model/types";
import {
  formatCompactWon,
  formatNumber,
  SALES_TYPE_LABELS,
} from "./salesPerformanceView";
import { bySalesTypeNote, wholePercent } from "./varietyStatsView";

/** 화면 위에 나란히 두는 합계 하나. 값이 없으면 `-`이고 단위를 쓰지 않는다. */
export type Figure = {
  label: string;
  value: string;
  unit: string;
  /** 값 옆이나 아래에 쓰는 설명. 빈 문구는 넣지 않는다. */
  notes: string[];
  /** 값을 그대로 믿으면 안 될 때 이름 옆에 쓴다. */
  badge?: string;
};

const NET_OF_COMMISSION_BADGE = "경매 수수료 차감 추정";

export function salesPerformanceFigures(
  total: SalesPerformanceTotal,
  netOfCommission: boolean,
): Figure[] {
  const byType = (total.bySalesType ?? []).filter(
    (row) => row.salesType != null,
  );
  const note = (value: (row: (typeof byType)[number]) => string) =>
    byType
      .map((row) => `${SALES_TYPE_LABELS[row.salesType!]} ${value(row)}`)
      .join(" · ");
  return [
    figure(
      "매출",
      total.amount ?? 0,
      "원",
      [note((row) => formatCompactWon(row.amount ?? 0))],
      netOfCommission,
    ),
    figure("판매 수량", total.quantity ?? 0, "분", ["경매는 낙찰 수량"]),
    figure("전표", total.slipCount ?? 0, "건", [
      note((row) => formatNumber(row.slipCount ?? 0)),
    ]),
    figure("평균 단가", total.averageUnitPrice, "원", ["매출 ÷ 판매 수량"]),
  ];
}

/** 품종 판매 통계의 합계. PC와 휴대폰이 같은 값을 쓴다. */
export function varietyStatsFigures(data: VarietyStats): Figure[] {
  const price = data.price ?? {};
  const auction = data.auction?.total ?? {};
  const results = auction.resultLotCount ?? 0;
  const waiting = (auction.lotCount ?? 0) - results;
  const soldOut = auction.soldOutLotCount ?? 0;
  const firstRound = auction.firstRoundSoldOutLotCount ?? 0;
  const partial = auction.partiallySoldRoundCount ?? 0;
  const unconfirmed = auction.unconfirmedFailureRoundCount ?? 0;
  const won = (value: number | null | undefined) =>
    value == null ? null : formatNumber(value);
  const sold = (value: number | undefined) =>
    value ? formatNumber(value) : null;
  const noLots = "경매 결과가 없습니다";
  const firstRoundPercent = wholePercent(firstRound, results);

  return [
    figure(
      "평균 단가",
      price.averageUnitPrice,
      "원",
      [
        bySalesTypeNote(SALES_TYPE_LABELS, {
          DIRECT: won(price.directAverageUnitPrice),
          AUCTION: won(price.auctionAverageUnitPrice),
        }),
      ],
      data.auctionAmount === "NET_OF_COMMISSION",
    ),
    figure("판매 수량", price.quantity ?? 0, "분", [
      bySalesTypeNote(SALES_TYPE_LABELS, {
        DIRECT: sold(price.directQuantity),
        AUCTION: sold(price.auctionQuantity),
      }),
    ]),
    {
      label: "1번째 경매에서 다 팔림",
      value: firstRoundPercent.replace("%", ""),
      unit: firstRoundPercent.endsWith("%") ? "%" : "",
      notes: present(
        results
          ? [
              `출하 품목 ${formatNumber(results)}개 중 ${formatNumber(firstRound)}개`,
              waiting > 0
                ? `결과가 아직 없는 ${formatNumber(waiting)}개 제외`
                : "",
            ]
          : [noLots],
      ),
    },
    {
      label: "다 팔리기까지",
      value:
        auction.averageDaysToSellOut == null
          ? "-"
          : String(auction.averageDaysToSellOut),
      unit: auction.averageDaysToSellOut == null ? "" : "일",
      notes: soldOut
        ? [
            "출하일부터 마지막 낙찰일까지 평균",
            `다 팔린 ${formatNumber(soldOut)}개 기준`,
          ]
        : [results ? "다 팔린 품목이 없습니다" : noLots],
    },
    figure("유찰", results ? auction.failedRoundCount : null, "번", [
      results
        ? `출하 품목 ${formatNumber(results)}개 중 ${formatNumber(auction.failedLotCount)}개에서`
        : noLots,
      present([
        partial ? `일부만 팔림 ${formatNumber(partial)}번` : "",
        unconfirmed ? `확인 전 추정 ${formatNumber(unconfirmed)}번` : "",
      ]).join(" · "),
    ]),
  ];
}

function figure(
  label: string,
  value: number | null | undefined,
  unit: string,
  notes: string[],
  netOfCommission = false,
): Figure {
  return {
    label,
    value: formatNumber(value),
    unit: value == null ? "" : unit,
    notes: present(notes),
    badge: netOfCommission ? NET_OF_COMMISSION_BADGE : undefined,
  };
}

function present(notes: string[]) {
  return notes.filter(Boolean);
}
