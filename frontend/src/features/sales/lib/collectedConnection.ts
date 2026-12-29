import type { components } from "@/shared/api/generated/openapi";

type Schemas = components["schemas"];
type Blocker = Schemas["ConnectionBlocker"];
type RelinkIssue = NonNullable<
  Schemas["ConnectionChangePreview"]["relinkIssue"]
>;
type Row = Schemas["CollectedAuctionRow"];

export type BlockerCard = {
  key: string;
  label: string;
  text: string;
  /** Where the person can undo it. Left out when the app has no way to. */
  target?:
    | { kind: "lot"; label: string; lotId: number }
    | { kind: "refresh"; label: string };
};

export const STALE_CONNECTION_CARD: BlockerCard = {
  key: "stale",
  label: "다른 사람이 먼저 바꿈",
  text: "보고 있는 동안 이 결과의 연결이 바뀌었습니다. 새 내용을 확인한 뒤 다시 해주세요.",
  target: { kind: "refresh", label: "새로고침" },
};

/** 서버가 준 막힌 이유를 이유·먼저 할 일·이동할 곳으로 바꾼다. */
export function blockerCards(blockers: Blocker[]): BlockerCard[] {
  return blockers.flatMap((blocker): BlockerCard[] => {
    const lotId = blocker.lotId ?? 0;
    const key = `${blocker.reason}/${lotId}`;
    switch (blocker.reason) {
      case "RETURN_ARRIVAL":
        return [
          {
            key,
            label: "농장 반환 도착이 있음",
            text: `이 출하 품목은 ${dateText(blocker.arrivalDate)}농장으로 돌아온 기록이 있습니다. 도착 기록을 취소하고 후속 처리를 재경매로 바꾸면 할 수 있습니다.`,
            target: { kind: "lot", label: "도착 기록 보기", lotId },
          },
        ];
      case "FARM_RETURN_DECIDED":
        return [
          {
            key,
            label: "농장 반환으로 결정됨",
            text: "남은 수량을 농장으로 돌려받기로 한 출하 품목입니다. 후속 처리를 재경매로 바꾸면 할 수 있습니다.",
            target: { kind: "lot", label: "후속 처리 보기", lotId },
          },
        ];
      case "DISPOSAL_DECIDED":
        return [
          {
            key,
            label: "경매장에서 처리함",
            text: "남은 수량을 경매장에서 처리한 출하 품목입니다. 이 결정은 되돌릴 수 없어 연결도 바꿀 수 없습니다.",
            target: { kind: "lot", label: "출하 품목 보기", lotId },
          },
        ];
      case "PROCEEDS_LINKED":
        return [
          {
            key: `${key}/${blocker.proceedsId}`,
            label: "경매 대금이 연결됨",
            text: `이 결과는 이미 경매 대금 #${blocker.proceedsId}에 포함됐습니다. 대금 연결을 푸는 기능이 아직 없어 지금은 바꿀 수 없습니다.`,
          },
        ];
      default:
        return [];
    }
  });
}

function dateText(date: string | null | undefined) {
  const [, month, day] = date?.split("-") ?? [];
  return month && day ? `${Number(month)}월 ${Number(day)}일에 ` : "";
}

const relinkIssueLabels: Record<RelinkIssue, string> = {
  QUANTITY_EXCEEDED:
    "고친 수량이 이 출하 품목에 연결할 수 있는 수량보다 많습니다.",
  SPLIT_QUANTITY_CHANGED:
    "여러 출하 품목에 나눠 연결된 줄이라 수량을 바꾸면 그대로 다시 연결할 수 없습니다.",
  SHIPMENT_DATE_BEFORE_LOT:
    "고친 출하일이 연결된 출하 품목의 출하일보다 이릅니다.",
  GRADE_CONFLICT: "품명 코드와 등급 표기가 서로 맞지 않습니다.",
};

/** 같은 품목에 다시 연결할 수 없는 이유와, 값만 고치는 방법. */
export function relinkIssueMessage(issue: RelinkIssue) {
  return `${relinkIssueLabels[issue]} 다시 연결을 끄면 값만 고치고, 연결은 매칭 화면에서 직접 고를 수 있습니다.`;
}

/** 화면이 보던 연결이 이미 바뀌어 다시 읽어야 하는 오류. */
export function isStaleConnection(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  return (
    code === "COLLECTED_RESULT_CHANGED" || code === "CONCURRENT_MODIFICATION"
  );
}

export type CorrectionDraft = {
  itemName: string;
  grade: string;
  shipmentDate: string;
  quantity: string;
  unitPrice: string;
  saleAmount: string;
  memo: string;
};

export function correctionDraft(row: Row | undefined): CorrectionDraft {
  return {
    itemName: row?.itemName ?? "",
    grade: row?.grade ?? "",
    shipmentDate: row?.shipmentDate ?? "",
    quantity: row?.quantity?.toString() ?? "",
    unitPrice: row?.unitPrice?.toString() ?? "",
    saleAmount: row?.saleAmount?.toString() ?? "",
    memo: row?.memo ?? "",
  };
}

/** 정정 요청에 보낼 값. 필수 칸이 비었거나 숫자가 아니면 undefined. */
export function correctionValues(draft: CorrectionDraft) {
  const itemName = draft.itemName.trim();
  const unitPrice = draft.unitPrice.trim();
  if (
    !itemName ||
    !isWhole(draft.quantity) ||
    !isWhole(draft.saleAmount) ||
    (unitPrice && !isWhole(unitPrice)) ||
    Number(draft.quantity) < 1
  )
    return undefined;
  return {
    itemName,
    grade: draft.grade.trim(),
    memo: draft.memo.trim(),
    shipmentDate: draft.shipmentDate || undefined,
    quantity: Number(draft.quantity),
    unitPrice: unitPrice ? Number(unitPrice) : undefined,
    saleAmount: Number(draft.saleAmount),
  };
}

function isWhole(value: string) {
  return /^\d+$/.test(value.trim());
}
