import type { SalesSlipReadingProgress } from "../api/types";

export type SalesReadingStep = NonNullable<
  SalesSlipReadingProgress["steps"]
>[number];

/** Results of one finished request, counted when its answer reached this screen. */
export type SalesReadingBatch = {
  steps: SalesReadingStep[];
  finishedAt: string;
  read: number;
  failed: number;
};

/** Photos being read again in high resolution right now. */
export function rereadingPhotoIds(progress?: SalesSlipReadingProgress) {
  const last = progress?.steps
    ?.filter((step) => step.kind?.startsWith("REREAD_"))
    .at(-1);
  return progress?.stage === "READING" && last?.kind === "REREAD_STARTED"
    ? (last.photoIds ?? [])
    : [];
}

/** What is known to be happening. No percentage or per-row state is guessed. */
export function salesReadingStatus(
  progress: SalesSlipReadingProgress | undefined,
  preparing: boolean,
): { title: string; description: string } {
  if (preparing)
    return {
      title: "AI 입력 준비 중",
      description: "전표 사진을 보낼 준비를 하고 있습니다.",
    };
  const count = progress?.photoIds?.length ?? 0;
  if (progress?.stage === "DONE")
    return {
      title: "입력 결과 받는 중",
      description: "읽은 내용을 화면에 옮기고 있습니다.",
    };
  if (progress?.stage === "VALIDATING")
    return {
      title: "수량·금액 확인 중",
      description:
        "수량과 금액을 대조하고 거래처·품종 연결을 확인하고 있습니다.",
    };
  if (progress?.stage !== "READING")
    return {
      title: "전표 전송·응답 대기 중",
      description: "사진을 보내고 응답을 기다리고 있습니다.",
    };
  const rereading = rereadingPhotoIds(progress);
  if (rereading.length)
    return {
      title: "흐린 전표 다시 읽는 중",
      description: `${count}개 중 흐린 ${rereading.length}개를 큰 사진으로 다시 읽고 있습니다.`,
    };
  if (progress.activity?.searching)
    return {
      title: "거래처·품종 후보 검색 중",
      description: `전표 ${count}개를 함께 읽으며 등록된 이름을 찾고 있습니다.`,
    };
  return {
    title: "전표 내용 읽는 중",
    description: `전표 ${count}개를 함께 읽고 있습니다. 결과가 오면 수량과 금액을 확인합니다.`,
  };
}

export function salesReadingStepLabel(step: SalesReadingStep) {
  const count = step.photoIds?.length ?? 0;
  switch (step.kind) {
    case "READING_STARTED":
      return `전표 ${count}개 읽기 시작`;
    case "LOOKUP_DONE":
      return `${step.lookup?.tool === "search_partners" ? "거래처" : "품종"} "${step.lookup?.query ?? ""}" 검색 · 후보 ${step.lookup?.results ?? 0}개`;
    case "FIRST_READ_DONE":
      return `전표 ${count}개 첫 판독 완료`;
    case "REREAD_STARTED":
      return `흐린 전표 ${count}개 큰 사진으로 다시 읽기 시작`;
    case "REREAD_DONE":
      return `흐린 전표 ${count}개 다시 읽기 완료`;
    case "REREAD_FAILED":
      return "큰 사진으로 다시 읽지 못해 첫 판독값 사용";
    case "CHECKING_STARTED":
      return "수량·금액과 이름 연결 확인";
    default:
      return "";
  }
}

export type SalesReadingHistoryLine = { key: string; at: string; text: string };

export function salesReadingHistory(
  batches: SalesReadingBatch[],
  current?: SalesSlipReadingProgress,
): SalesReadingHistoryLine[] {
  const lines = (steps: SalesReadingStep[], batch: number) =>
    steps.flatMap((step) => {
      const text = salesReadingStepLabel(step);
      return text && step.at
        ? [{ key: `${batch}-${step.sequence}`, at: step.at, text }]
        : [];
    });
  return [
    ...batches.flatMap((batch, index) => [
      ...lines(batch.steps, index),
      {
        key: `${index}-done`,
        at: batch.finishedAt,
        text: `전표 ${batch.read}개 입력 완료${batch.failed ? ` · ${batch.failed}개 읽기 실패` : ""}`,
      },
    ]),
    ...lines(current?.steps ?? [], batches.length),
  ];
}
