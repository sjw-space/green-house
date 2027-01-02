"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { requestApi } from "@/shared/api/client";
import type { components } from "@/shared/api/generated/openapi";
import { DataTableCreateButton } from "@/shared/ui/DataTableCreateButton";
import {
  DialogFacts,
  DialogFrame,
  DialogNotice,
} from "@/shared/ui/DialogFrame";
import { salesQueryKeys } from "../../model/salesQueryKeys";
import { Button } from "@/shared/ui/primitives/button";

export function CollectedAuctionAutoMatch({ enabled }: { enabled: boolean }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const preview = useQuery({
    queryKey: salesQueryKeys.collectedResults.matchPreview,
    enabled: open,
    staleTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) =>
      requestApi<components["schemas"]["AutoMatchPreview"]>(
        "/auction-results/auto-match/preview",
        { signal },
      ),
  });
  const match = useMutation({
    mutationFn: (rulesVersion: number) =>
      requestApi<components["schemas"]["AutoMatchResult"]>(
        `/auction-results/auto-match?rulesVersion=${rulesVersion}`,
        { method: "POST" },
      ),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({
          queryKey: salesQueryKeys.collectedResults.matchPreview,
        }),
        client.invalidateQueries({
          queryKey: salesQueryKeys.collectedResults.groups,
        }),
        client.invalidateQueries({
          queryKey: salesQueryKeys.collectedResults.rows,
        }),
        client.invalidateQueries({
          queryKey: salesQueryKeys.collectedResults.reviews,
        }),
        client.invalidateQueries({ queryKey: salesQueryKeys.auction.all }),
        client.invalidateQueries({ queryKey: salesQueryKeys.slips.all }),
      ]),
  });

  const counts = match.data
    ? ([
        ["연결 완료", match.data.confirmedCount],
        ["검토 필요", match.data.reviewCount],
        ["미연결", match.data.remainingCount],
      ] as const)
    : preview.data && !preview.isFetching && !match.isPending
      ? ([
          ["연결 예정", preview.data.proposedCount],
          ["검토 필요", preview.data.reviewCount],
          ["미연결 전체", preview.data.pendingCount],
        ] as const)
      : null;
  const limited = (match.data ?? preview.data)?.searchLimitReached === true;

  return (
    <>
      <DataTableCreateButton
        disabled={!enabled}
        onClick={() => {
          match.reset();
          setOpen(true);
        }}
      >
        자동 매칭
      </DataTableCreateButton>
      {open ? (
        <DialogFrame
          title="경매 결과 자동 매칭"
          width="max-w-md"
          saving={match.isPending}
          error={(match.error ?? (match.data ? null : preview.error))?.message}
          actions={
            match.data ? null : (
              <Button
                type="button"
                disabled={
                  match.isPending ||
                  preview.isFetching ||
                  !preview.data?.pendingCount ||
                  preview.data.rulesVersion === undefined
                }
                onClick={() => {
                  const version = preview.data?.rulesVersion;
                  if (version !== undefined) match.mutate(version);
                }}
              >
                {match.isPending ? "매칭 중…" : "매칭 실행"}
              </Button>
            )
          }
          onClose={() => setOpen(false)}
        >
          <DialogNotice>
            전체 미연결 결과를 확인합니다. 바로 연결할 행은 확정하고, 사람이
            확인할 행은 검토 필요로 표시합니다.
          </DialogNotice>
          <div role="status">
            {match.isPending ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                경매 결과를 매칭하고 있습니다.
              </p>
            ) : counts ? (
              <DialogFacts
                facts={counts.map(([label, count]) => ({
                  label,
                  value: `${count?.toLocaleString("ko-KR")}건`,
                }))}
              />
            ) : preview.isFetching ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                연결 가능한 결과를 계산하고 있습니다.
              </p>
            ) : null}
          </div>
          {counts && limited ? (
            <DialogNotice>일부 결과는 상세에서 검토해 주세요.</DialogNotice>
          ) : null}
        </DialogFrame>
      ) : null}
    </>
  );
}
