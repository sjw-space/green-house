"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SalesSlip } from "@/entities/farm/types";
import { PaginationControls } from "@/shared/ui/PaginationControls";
import { isMemoChange, slipChangeLine } from "../../lib/slipCorrection";
import { Change } from "../common/CorrectionDialogParts";
import { slipCorrectionHistoryOptions } from "./salesSlipCorrectionQueries";

/** 전표를 정정한 기록. 최근 것부터, 전후 값·사유·정정한 사람을 보여준다. */
export function SalesSlipCorrectionHistory({
  salesSlipId,
  salesType,
}: {
  salesSlipId: number;
  salesType: SalesSlip["salesType"];
}) {
  const [page, setPage] = useState(0);
  const history = useQuery(slipCorrectionHistoryOptions(salesSlipId, page));
  if (history.isPending)
    return (
      <p role="status" className="py-10 text-center text-sm">
        정정 이력을 불러오는 중입니다.
      </p>
    );
  if (history.isError)
    return (
      <p role="alert" className="py-10 text-center text-sm">
        정정 이력을 불러오지 못했습니다.{" "}
        <button
          type="button"
          className="underline"
          onClick={() => void history.refetch()}
        >
          다시 조회
        </button>
      </p>
    );
  const totalPages = history.data.totalPages ?? 1;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 lg:px-(--pane-x) lg:pt-1">
        {history.data.content?.map((record) => (
          <li
            key={record.correctionNo}
            className="space-y-2.5 rounded-md border border-border px-4 py-3 text-sm"
          >
            <p className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground lg:text-meta">
              <time dateTime={record.correctedAt} className="tabular-nums">
                {record.correctedAt?.slice(2, 16).replace("T", " ")}
              </time>
              <span className="font-semibold">{record.correctedBy}</span>
            </p>
            <dl className="space-y-1.5">
              {record.changes?.map((change, index) => {
                const { name, before, after, summary } = slipChangeLine(
                  change,
                  salesType,
                );
                return summary ? (
                  <div
                    key={index}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <dt className="min-w-0 text-foreground-subtle">{name}</dt>
                    <dd className="shrink-0 font-bold text-warning tabular-nums">
                      {summary}
                    </dd>
                  </div>
                ) : (
                  <Change
                    key={index}
                    name={name}
                    before={before}
                    after={after}
                    text={isMemoChange(change)}
                  />
                );
              })}
            </dl>
            <p className="rounded bg-panel px-3 py-2 break-words whitespace-pre-wrap">
              <span className="mr-2 text-xs font-semibold text-muted-foreground">
                사유
              </span>
              {record.reason}
            </p>
          </li>
        ))}
      </ol>
      {totalPages > 1 && (
        <div className="shrink-0 border-t border-border-subtle px-3 py-2 lg:px-(--pane-x)">
          <PaginationControls
            pageCount={totalPages}
            pageIndex={page}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
