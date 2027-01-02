"use client";

import { useQuery } from "@tanstack/react-query";
import { useRef, useState, type ReactNode } from "react";
import { requestApi } from "@/shared/api/client";
import type { components } from "@/shared/api/generated/openapi";
import { Button } from "@/shared/ui/primitives/button";
import { PhotoPager } from "../slips/PhotoPager";
import { PhotoZoomDialog } from "../slips/PhotoZoomDialog";
import { SalesSlipPhotoViewer } from "../slips/SalesSlipPhotoViewer";
import type { Result } from "./collectedAuctionDisplay";

import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";
type SourcePage = components["schemas"]["FaxOriginalPage"];

/**
 * 결과 행 표 자리에 보이는 팩스 원본.
 * 선택한 행이 있는 결과지와 쪽을 먼저 연다.
 */
export function CollectedAuctionSourcePanel({
  documents,
  selected,
  numberedDocuments = false,
  toggle,
}: {
  documents: ReadonlyMap<string, Result[]>;
  selected?: Result;
  /** 파일 이름 대신 `결과지 1`처럼 순번으로 부른다(휴대폰). */
  numberedDocuments?: boolean;
  toggle: ReactNode;
}) {
  const selectedDocument = selected?.documentId ?? selected?.originalPath;
  const [choice, setChoice] = useState<{ documentId?: string; page?: number }>(
    {},
  );
  const [choiceFor, setChoiceFor] = useState(selected);
  if (choiceFor !== selected) {
    setChoiceFor(selected);
    setChoice({});
  }
  const documentId = choice.documentId ?? selectedDocument;
  const currentDocument =
    documentId && documents.has(documentId)
      ? documentId
      : documents.keys().next().value;
  const sourceRows = (currentDocument && documents.get(currentDocument)) || [];
  const reference =
    sourceRows.find((row) => row === selected && row.resultId != null) ??
    sourceRows.find((row) => row.resultId != null);
  const selectedSource = sourceRows.find((row) => row === selected);
  const page =
    choice.page ?? selectedSource?.pageNumber ?? reference?.pageNumber ?? 1;
  const image = useQuery({
    queryKey: salesQueryKeys.collectedResults.sourcePage(
      reference?.resultId,
      page,
    ),
    enabled: reference != null,
    queryFn: ({ signal }) =>
      requestApi<SourcePage>(
        `/auction-results/${reference?.resultId}/source-image?page=${page}`,
        { signal },
        "팩스 원본 사진을 불러오지 못했습니다.",
      ),
    retry: false,
    gcTime: 0,
  });
  const [zoomed, setZoomed] = useState(false);
  const photoArea = useRef<HTMLDivElement>(null);
  const photo = image.data?.contentBase64
    ? {
        src: `data:image/png;base64,${image.data.contentBase64}`,
        alt: `팩스 원본 ${page}쪽`,
      }
    : null;
  const status = !reference ? (
    <p className="py-10 text-center text-sm text-muted-foreground">
      이 결과지에 연결된 팩스 사진이 없습니다.
    </p>
  ) : image.isPending ? (
    <p role="status" className="py-10 text-center text-sm">
      원본 사진을 불러오는 중입니다.
    </p>
  ) : image.isError ? (
    <p role="alert" className="py-10 text-center text-sm text-destructive">
      {image.error.message}
    </p>
  ) : null;

  return (
    <section
      aria-label="원본 결과지"
      className="flex min-h-0 min-w-0 flex-1 flex-col rounded-md border border-border bg-white lg:rounded-none lg:border-0"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-3 py-2 max-lg:border-b max-lg:border-border-subtle lg:px-(--pane-x) lg:py-1.5">
        <h3 className="flex h-8 items-center text-base font-semibold text-foreground lg:text-sm">
          원본 결과지
        </h3>
        {documents.size > 1 && (
          <label className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="sr-only">결과지</span>
            <select
              value={currentDocument}
              className="h-8 max-w-48 min-w-0 rounded-sm border border-input bg-white px-1.5 max-lg:h-10 max-lg:text-base lg:text-sm"
              onChange={(event) =>
                setChoice({ documentId: event.target.value })
              }
            >
              {[...documents].map(([id, rows], index) => (
                <option key={id} value={id}>
                  {numberedDocuments
                    ? `결과지 ${index + 1}`
                    : (rows[0]?.originalPath ?? id)}
                </option>
              ))}
            </select>
          </label>
        )}
        {!numberedDocuments && documents.size === 1 && sourceRows[0] && (
          <span className="min-w-0 truncate text-xs break-all text-muted-foreground lg:text-meta">
            {sourceRows[0].originalPath ?? currentDocument}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2 text-xs lg:text-sm">
          {selectedSource && (
            <span className="text-muted-foreground lg:text-meta">
              선택한 행 {selectedSource.pageNumber}쪽
            </span>
          )}
          {reference && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="max-lg:h-10 max-lg:px-3"
                aria-label="이전 페이지"
                disabled={image.isPending || page <= 1}
                onClick={() => setChoice({ documentId, page: page - 1 })}
              >
                이전
              </Button>
              <span aria-live="polite" className="tabular-nums">
                {page}
                {image.data?.pageCount != null && ` / ${image.data.pageCount}`}
                쪽
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="max-lg:h-10 max-lg:px-3"
                aria-label="다음 페이지"
                disabled={page >= (image.data?.pageCount ?? page)}
                onClick={() => setChoice({ documentId, page: page + 1 })}
              >
                다음
              </Button>
            </>
          )}
          {toggle}
        </div>
      </div>
      <div
        ref={photoArea}
        tabIndex={-1}
        className="min-h-0 flex-1 bg-muted p-2 outline-none [&>button]:h-full"
      >
        {photo ? (
          <SalesSlipPhotoViewer
            key={`${currentDocument}/${page}`}
            {...photo}
            width={image.data?.width}
            height={image.data?.height}
            className="h-full w-full object-contain"
            marked
            onOpen={() => setZoomed(true)}
          />
        ) : (
          status
        )}
      </div>
      {zoomed && (
        <PhotoZoomDialog
          {...photo}
          title="팩스 원본"
          back="경매 결과"
          status={status}
          pages={
            <PhotoPager
              key={currentDocument}
              page={page}
              pageCount={image.data?.pageCount}
              onChange={(next) => setChoice({ documentId, page: next })}
            />
          }
          caption={selectedSource && `선택한 행 ${selectedSource.pageNumber}쪽`}
          onClose={() => setZoomed(false)}
          onReturnFocus={() => {
            const area = photoArea.current;
            (area?.querySelector("button") ?? area)?.focus();
          }}
        />
      )}
    </section>
  );
}
