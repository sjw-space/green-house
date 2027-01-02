"use client";

import { useEffect, useState } from "react";
import { ChevronDown, LoaderCircle } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui/primitives/popover";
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

/** 자동 입력 버튼 자리에 놓는 진행 상태. 누르면 `작업 내역`이 열린다. */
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
        `${extractionProgress.completed - extractionProgress.failed}/${extractionProgress.total} 완료`,
        extractionProgress.failed ? `${extractionProgress.failed}개 실패` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const lookupText = lookup
    ? `이름 검색 ${activity?.calls ?? 0}회 · 최근 ${lookup.tool === "search_partners" ? "거래처" : "품종"} "${lookup.query ?? ""}" ${lookup.results == null ? "검색 중" : `후보 ${lookup.results.toLocaleString()}개`}`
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
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <span role="status" className="sr-only">
        {title}
        {reading && counts ? ` ${counts}` : ""}
      </span>
      <Popover>
        <PopoverTrigger
          type="button"
          title="작업 내역 보기"
          className="flex h-8 min-w-0 items-center gap-2 rounded-md border border-[#8cc9a1] bg-[#e3f3e7] px-3 whitespace-nowrap text-[#17492a] hover:bg-[#d6ecdc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-lg:h-11 max-lg:flex-1 lg:rounded-sm lg:border-[#b5cce6] lg:bg-info-soft lg:text-info lg:hover:bg-[#dbe8f7]"
        >
          <LoaderCircle
            className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span className="truncate font-semibold">{title}</span>
          <span className="shrink-0 text-xs tabular-nums">
            {reading && counts ? `${counts} · ` : ""}
            {elapsedLabel(seconds)}
          </span>
          <ChevronDown
            className="ml-auto h-4 w-4 shrink-0"
            aria-hidden="true"
          />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label="작업 내역"
          className="z-[1500] max-h-[min(28rem,60dvh)] w-96 space-y-2.5 overflow-y-auto text-xs leading-5"
        >
          <p>{description}</p>
          {reading ? (
            <p className="text-muted-foreground">
              입력을 마친 전표는 목록에서 먼저 볼 수 있고, 편집과 저장은 자동
              입력이 끝나면 할 수 있습니다.
            </p>
          ) : null}
          {reading &&
          extractionProgress &&
          extractionProgress.batchCount > 1 &&
          extractionProgress.batchIndex ? (
            <p className="tabular-nums">
              {extractionProgress.batchIndex}/{extractionProgress.batchCount}
              번째 묶음
            </p>
          ) : null}
          {reading && lookupText ? <p>{lookupText}</p> : null}
          {reading && activity?.summary ? (
            <p className="break-words whitespace-pre-wrap">
              AI 진행 설명: {activity.summary}
            </p>
          ) : null}
          {reading && readingProgressUnavailable ? (
            <p className="text-[#835719]">
              세부 진행 상태를 불러오지 못했습니다. 자동 입력 결과를 기다리고
              있습니다.
            </p>
          ) : null}
          {activePhotos.length ? (
            <ul
              aria-label="현재 처리 중인 사진·전표"
              className="flex flex-wrap gap-1.5"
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
                      className="block max-w-full truncate rounded border border-[#bedfc7] bg-white px-2 py-0.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-lg:py-2"
                    >
                      {photo.fileName}
                    </button>
                  ) : (
                    <span
                      title={photo.fileName}
                      className="block max-w-full truncate rounded border border-[#bedfc7] bg-white px-2 py-0.5"
                    >
                      {photo.fileName}
                    </span>
                  )}
                  {rereading.includes(photo.id) ? (
                    <span className="shrink-0 text-[#835719]">
                      큰 사진으로 다시 읽는 중
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {history.length ? (
            <ol className="space-y-0.5 border-t border-border-subtle pt-2">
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
          ) : null}
        </PopoverContent>
      </Popover>
      {onCancel ? (
        <button
          type="button"
          className="h-8 shrink-0 rounded-md border border-input bg-white px-3 font-semibold text-[#29422e] hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-lg:h-11 lg:rounded-sm lg:font-normal lg:text-foreground"
          onClick={onCancel}
        >
          읽기 중지
        </button>
      ) : null}
    </div>
  );
}
