"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { SalesSlipReadingProgress } from "../../api/types";
import {
  rereadingPhotoIds,
  salesReadingHistory,
  salesReadingStatus,
  type SalesReadingBatch,
} from "../../lib/salesReadingProgress";

// Two digits each, so the times line up in the list.
const clock = new Intl.DateTimeFormat("en-GB", { timeStyle: "medium" });

function elapsedLabel(seconds: number) {
  return seconds < 60
    ? `${seconds}초`
    : `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
}

export function SalesSlipPhotoProgress({
  operation,
  readingProgress,
  readingProgressUnavailable,
  preparingReadingSession,
  activePhotos,
  onSelectPhoto,
  onCancel,
  extractionProgress,
  regionProcessingMode = "automatic",
  regionProcessingProgress,
}: {
  operation: "upload" | "prepare" | "read" | "save" | "cancel";
  readingProgress?: SalesSlipReadingProgress;
  readingProgressUnavailable: boolean;
  preparingReadingSession: boolean;
  activePhotos: { id: string; fileName: string }[];
  onSelectPhoto?: (id: string) => void;
  onCancel?: () => void;
  extractionProgress?: {
    completed: number;
    failed: number;
    total: number;
    batchIndex: number;
    batchCount: number;
    batches: SalesReadingBatch[];
  };
  regionProcessingMode?: "automatic" | "manual";
  regionProcessingProgress?: {
    completed: number;
    total: number;
    photoIds: string[];
  };
}) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const update = () =>
      setSeconds(Math.floor((performance.now() - started) / 1000));
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const activity = readingProgress?.activity;
  const lookup = activity?.latestLookup;
  const reading = operation === "read";
  const status = salesReadingStatus(readingProgress, preparingReadingSession);
  const rereading = reading ? rereadingPhotoIds(readingProgress) : [];
  const history = reading
    ? salesReadingHistory(extractionProgress?.batches ?? [], readingProgress)
    : [];
  const counts = extractionProgress
    ? [
        `${extractionProgress.total}개 중 ${extractionProgress.completed - extractionProgress.failed}개 입력 완료`,
        extractionProgress.failed
          ? `${extractionProgress.failed}개 읽기 실패`
          : "",
        extractionProgress.batchCount > 1 && extractionProgress.batchIndex
          ? `${extractionProgress.batchIndex}/${extractionProgress.batchCount}번째 묶음`
          : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const title =
    operation === "prepare"
      ? regionProcessingMode === "manual"
        ? "전표 사진 만드는 중"
        : `전표 찾는 중${regionProcessingProgress ? ` (${regionProcessingProgress.completed}/${regionProcessingProgress.total}장 완료)` : ""}`
      : operation === "cancel"
        ? "자동 입력 중지 중"
        : reading
          ? status.title
          : operation === "upload"
            ? "사진 준비 중"
            : "전표 저장 중";
  const description =
    operation === "prepare"
      ? regionProcessingMode === "manual"
        ? "선택한 영역을 잘라 전표 사진을 만들고 있습니다."
        : "사진에서 전표 영역을 찾고 있습니다. 자동 입력은 영역 찾기를 마치면 내용 읽기로 이어집니다."
      : operation === "cancel"
        ? "처리 종료를 확인하고 있습니다. 완료되면 다시 요청할 수 있습니다."
        : operation === "read"
          ? status.description
          : operation === "upload"
            ? "선택한 사진을 불러오고 있습니다."
            : "저장 결과를 확인하고 있습니다. 잠시 기다려주세요.";
  return (
    <div className="flex shrink-0 items-start gap-3 border-b border-[#cfe0d2] bg-secondary px-4 py-3 text-[#234b31]">
      <LoaderCircle
        className="mt-0.5 h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <div role="status" aria-atomic="true">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-xs text-[#526158]">{description}</p>
          {reading && counts ? (
            <p className="mt-1 text-xs font-semibold tabular-nums">{counts}</p>
          ) : null}
          {reading && lookup ? (
            <p className="mt-1 truncate text-xs" title={lookup.query ?? ""}>
              {`이름 검색 ${activity?.calls ?? 0}회 · 최근 ${lookup.tool === "search_partners" ? "거래처" : "품종"} "${lookup.query ?? ""}" ${lookup.results == null ? "검색 중" : `후보 ${lookup.results.toLocaleString()}개`}`}
            </p>
          ) : null}
          {operation === "read" && activity?.summary ? (
            <p
              className="mt-1 line-clamp-2 text-xs break-words whitespace-pre-wrap text-[#526158]"
              title={activity.summary}
            >
              AI 진행 설명: {activity.summary}
            </p>
          ) : null}
          {operation === "read" && readingProgressUnavailable ? (
            <p className="mt-1 text-xs text-[#835719]">
              세부 진행 상태를 불러오지 못했습니다. 자동 입력 결과를 기다리고
              있습니다.
            </p>
          ) : null}
        </div>
        {activePhotos.length ? (
          <ul
            aria-label="현재 처리 중인 사진·전표"
            className="mt-2 flex max-h-20 flex-wrap gap-1.5 overflow-y-auto"
          >
            {activePhotos.map((photo) => (
              <li
                key={photo.id}
                className="flex max-w-full min-w-0 items-center gap-1"
              >
                {onSelectPhoto ? (
                  <button
                    type="button"
                    onClick={() => onSelectPhoto(photo.id)}
                    title={photo.fileName}
                    className="block max-w-full truncate rounded border border-[#bedfc7] bg-white px-2 py-1 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {photo.fileName}
                  </button>
                ) : (
                  <span
                    title={photo.fileName}
                    className="block max-w-full truncate rounded border border-[#bedfc7] bg-white px-2 py-1 text-xs"
                  >
                    {photo.fileName}
                  </span>
                )}
                {rereading.includes(photo.id) ? (
                  <span className="shrink-0 text-xs text-[#835719]">
                    큰 사진으로 다시 읽는 중
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {history.length ? (
          <details className="mt-2 text-xs">
            <summary className="w-fit cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-lg:py-2">
              작업 내역 {history.length}건
            </summary>
            <ol className="mt-1.5 max-h-36 space-y-1 overflow-y-auto">
              {history.map((line) => (
                <li key={line.key} className="flex gap-2">
                  <time
                    dateTime={line.at}
                    className="shrink-0 text-[#526158] tabular-nums"
                  >
                    {clock.format(new Date(line.at))}
                  </time>
                  <span className="min-w-0 break-words">{line.text}</span>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <span
          aria-hidden="true"
          className="text-xs text-[#526158] tabular-nums"
        >
          {elapsedLabel(seconds)} 경과
        </span>
        {onCancel ? (
          <button
            type="button"
            className="h-8 rounded-md border border-input bg-white px-3 text-xs font-semibold text-[#29422e] hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-lg:h-11"
            onClick={onCancel}
          >
            읽기 중지
          </button>
        ) : null}
      </div>
    </div>
  );
}
