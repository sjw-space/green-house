"use client";

import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { requestApi } from "@/shared/api/client";
import type { components } from "@/shared/api/generated/openapi";
import { useUrlPagedListState } from "@/shared/api/useUrlPagedListState";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { openMobileDetailParam } from "@/shared/lib/mobileDetailPanel";
import { DataTable } from "@/shared/ui/DataTable";
import { FilterCheck, FilterDateRange } from "@/shared/ui/FilterControls";
import { ListFilterToolbar } from "@/shared/ui/ListFilterToolbar";
import {
  periodFilterBadge,
  valueFilterBadge,
} from "@/shared/ui/listFilterBadges";
import { CollectedAuctionDetailPanel } from "./auction/CollectedAuctionDetailPanel";
import {
  numberLabel,
  rowKey,
  type Group,
  type ResultFilter,
} from "./auction/collectedAuctionDisplay";
import { CollectedAuctionAutoMatch } from "./auction/CollectedAuctionAutoMatch";
import { TabLayout, TabSplit } from "@/shared/ui/TabLayout";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { BusinessPartnerSelect } from "./common/BusinessPartnerSelect";
import { businessPartnerOptionQueryOptions } from "../model/salesQueryOptions";
import {
  auctionResultGroupKey,
  parseAuctionResultGroupKey,
  selectAuctionResultGroup,
} from "../lib/auctionResultGroupKey";
import { requestedListPage } from "../lib/requestedListPage";

import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";
const emptyGroupFilters = () => ({
  auctionNumber: "",
  from: "",
  to: "",
  auctionHouseId: "",
  reviewOnly: false,
});
type GroupFilters = ReturnType<typeof emptyGroupFilters>;
const groupFilterKeys = Object.keys(emptyGroupFilters());
const groupDetailParams = ["group", "row", "rowPage", "status"];
const groupPageSizes = [10, 20, 50];
const defaultGroupPageSize = 20;
const resultRowPageSize = 30;

function writeGroupFilters(params: URLSearchParams, filters: GroupFilters) {
  for (const [key, value] of Object.entries(filters)) {
    const filter = typeof value === "string" ? value.trim() : value;
    if (filter) params.set(key, String(filter));
    else params.delete(key);
  }
}

const selectionLabel = "underline-offset-4 hover:underline";

const groupColumns: ColumnDef<Group>[] = [
  {
    accessorKey: "auctionDate",
    header: "경매일",
    size: 80,
    cell: ({ row }) => (
      <button
        type="button"
        className={selectionLabel}
        aria-label={`${formatShortDate(row.original.auctionDate ?? "날짜 미확인")} ${row.original.auctionHouseName ?? "경매장 미확인"} 결과 보기`}
      >
        {formatShortDate(row.original.auctionDate ?? "미확인")}
      </button>
    ),
  },
  {
    accessorKey: "auctionHouseName",
    header: "경매장",
    size: 112,
    meta: { cellClassName: "font-semibold" },
    cell: ({ row }) => row.original.auctionHouseName ?? "미확인",
  },
  {
    accessorKey: "resultCount",
    header: "결과",
    size: 48,
    meta: { align: "right" },
  },
  {
    accessorKey: "pendingCount",
    header: "대기",
    cell: ({ row }) => (
      <LeftCount value={row.original.pendingCount} className="text-info" />
    ),
    size: 48,
    meta: { align: "right" },
  },
  {
    accessorKey: "reviewCount",
    header: "검토",
    cell: ({ row }) => (
      <LeftCount value={row.original.reviewCount} className="text-warning" />
    ),
    size: 48,
    meta: { align: "right" },
  },
  {
    accessorKey: "totalSaleAmount",
    header: "합계",
    size: 108,
    meta: { align: "right", cellClassName: "tabular-nums" },
    cell: ({ row }) => numberLabel(row.original.totalSaleAmount),
  },
];

/** Results still to handle: coloured only while there are any. */
function LeftCount({
  value = 0,
  className,
}: {
  value?: number;
  className: string;
}) {
  return (
    <span
      className={
        value > 0 ? `font-semibold ${className}` : "text-muted-foreground"
      }
    >
      {value.toLocaleString("ko-KR")}
    </span>
  );
}

function pageNumber(value: string | null) {
  const page = Number(value);
  return Number.isInteger(page) && page >= 0 && page <= 2_147_483_647
    ? page
    : 0;
}

const groupKey = auctionResultGroupKey;

function groupQueryString(values: Record<string, string | number>) {
  return new URLSearchParams(
    Object.entries(values)
      .filter(([, value]) => value !== "")
      .map(([key, value]) => [key, String(value)]),
  ).toString();
}

export function SalesAuctionResultsPage() {
  const params = useSearchParams();
  const write = useUrlSearchParamsWriter();
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const auctionHouseId = params.get("auctionHouseId") ?? "";
  const auctionNumber = params.get("auctionNumber") ?? "";
  const reviewOnly = params.get("reviewOnly") === "true";
  const groupList = useUrlPagedListState({
    emptyFilters: emptyGroupFilters,
    filterKeys: groupFilterKeys,
    resetParamKeys: groupDetailParams,
    routeFilters: { auctionNumber, from, to, auctionHouseId, reviewOnly },
    writeFilterParams: writeGroupFilters,
  });
  const auctionHouse = useQuery({
    ...businessPartnerOptionQueryOptions(Number(auctionHouseId)),
    enabled: auctionHouseId !== "",
  });
  const filterBadges = [
    ...valueFilterBadge(
      "auctionNumber",
      `검색: ${auctionNumber}`,
      auctionNumber,
      groupList.removeFilters,
    ),
    ...periodFilterBadge(from, to, ["from", "to"], groupList.removeFilters),
    ...valueFilterBadge(
      "auctionHouseId",
      `경매장: ${auctionHouse.data?.name ?? `#${auctionHouseId}`}`,
      auctionHouseId,
      groupList.removeFilters,
    ),
    ...valueFilterBadge(
      "reviewOnly",
      "검토 필요만",
      reviewOnly,
      groupList.removeFilters,
    ),
  ];
  const page = pageNumber(params.get("page"));
  const requestedSize = Number(params.get("size"));
  const size = groupPageSizes.includes(requestedSize)
    ? requestedSize
    : defaultGroupPageSize;
  const rowPage = pageNumber(params.get("rowPage"));
  const statusParam = params.get("status");
  const status =
    statusParam === "MATCH_PENDING" ||
    statusParam === "REVIEW_REQUIRED" ||
    statusParam === "CONFIRMED" ||
    statusParam === "EXCLUDED"
      ? statusParam
      : "";

  const groupQuery = groupQueryString({
    from,
    to,
    auctionHouseId,
    auctionNumber,
    page,
    size,
    reviewOnly: reviewOnly ? "true" : "",
  });
  const groups = useQuery({
    queryKey: salesQueryKeys.collectedResults.groupPage(groupQuery),
    queryFn: ({ signal }) =>
      requestApi<components["schemas"]["FaxAuctionResultGroupPage"]>(
        `/auction-results/groups?${groupQuery}`,
        { signal },
      ),
    refetchInterval: 30_000,
  });

  const totalElements = groups.data?.totalElements ?? 0;
  const totalPages = groups.data?.sourceConfigured
    ? Math.ceil(totalElements / size)
    : undefined;
  useEffect(() => {
    if (totalPages === undefined) return;
    const lastPage = Math.max(0, totalPages - 1);
    if (page <= lastPage) return;
    write((url) => {
      url.set("page", String(lastPage));
      groupDetailParams.forEach((key) => url.delete(key));
    });
  }, [page, totalPages, write]);

  const items = groups.data?.items ?? [];
  const requestedGroup = params.get("group");
  const listedGroup = items.some((item) => groupKey(item) === requestedGroup);
  // A group opened by its key (a notification) may be on another page of the list.
  const requestedKey = parseAuctionResultGroupKey(requestedGroup);
  const directQuery = requestedKey
    ? groupQueryString({
        auctionDate: requestedKey.auctionDate ?? "",
        auctionHouseId: requestedKey.auctionHouseId ?? "",
      })
    : "";
  const directGroup = useQuery({
    queryKey: salesQueryKeys.collectedResults.group(directQuery),
    queryFn: ({ signal }) =>
      requestApi<components["schemas"]["FaxAuctionResultGroupLocation"]>(
        `/auction-results/group?${directQuery}`,
        { signal },
      ),
    enabled: requestedKey !== null && groups.isSuccess && !listedGroup,
  });
  // Move the list to the page that holds the requested group, so it is listed and selected.
  const jumpPage = requestedListPage({
    listed: listedGroup,
    filtered: Boolean(
      from || to || auctionHouseId || auctionNumber || reviewOnly,
    ),
    position: directGroup.data?.position,
    size,
    page,
  });
  useEffect(() => {
    if (jumpPage === null) return;
    write((url) => url.set("page", String(jumpPage)));
  }, [jumpPage, write]);
  const selected = selectAuctionResultGroup({
    items,
    requested: requestedGroup,
    listLoaded: groups.isSuccess,
    direct: { data: directGroup.data?.group, settled: !directGroup.isPending },
  });
  const selectedGroupKey = selected ? groupKey(selected) : undefined;
  const detailQuery = groupQueryString({
    auctionDate: selected?.auctionDate ?? "",
    auctionHouseId: selected?.auctionHouseId ?? "",
    auctionNumber,
    status,
    page: rowPage,
    size: resultRowPageSize,
  });
  const rows = useQuery({
    queryKey: salesQueryKeys.collectedResults.rowPage(
      selectedGroupKey,
      detailQuery,
    ),
    queryFn: ({ signal }) =>
      requestApi<components["schemas"]["FaxResultPageFaxAuctionResultRow"]>(
        `/auction-results/rows?${detailQuery}`,
        { signal },
      ),
    enabled: selected !== undefined,
    refetchInterval: 30_000,
  });

  // The original sheets stay reachable from an empty status tab or a later page.
  const documentQuery = groupQueryString({
    auctionDate: selected?.auctionDate ?? "",
    auctionHouseId: selected?.auctionHouseId ?? "",
    page: 0,
    size: resultRowPageSize,
  });
  const documentRows = useQuery({
    queryKey: salesQueryKeys.collectedResults.rowPage(
      selectedGroupKey,
      documentQuery,
    ),
    queryFn: ({ signal }) =>
      requestApi<components["schemas"]["FaxResultPageFaxAuctionResultRow"]>(
        `/auction-results/rows?${documentQuery}`,
        { signal },
      ),
    enabled: selected !== undefined && detailQuery !== documentQuery,
  });

  const rowSelection = params.get("row");
  const resultRows = rows.data?.items ?? [];
  const requestedRow = resultRows.find(
    (item) =>
      rowKey(item) === rowSelection ||
      (item.resultId != null && String(item.resultId) === rowSelection),
  );
  const selectedRow = requestedRow ?? resultRows[0];

  function selectGroup(group: Group) {
    write((next) => {
      next.set("group", groupKey(group));
      for (const name of ["row", "rowPage", "status"]) next.delete(name);
      openMobileDetailParam(next);
    }, "push");
  }

  function selectStatus(value: ResultFilter) {
    if (value === status) return;
    write((next) => {
      if (value) next.set("status", value);
      else next.delete("status");
      next.delete("rowPage");
      next.delete("row");
    }, "push");
  }

  /** 직접 추가한 줄은 목록 끝에 붙으므로 마지막 쪽에서 고른다. */
  function selectAddedRow(resultId: number) {
    const before =
      (selected?.resultCount ?? 0) + (selected?.excludedCount ?? 0);
    write((next) => {
      next.delete("status");
      if (auctionNumber) next.delete("rowPage");
      else next.set("rowPage", String(Math.floor(before / resultRowPageSize)));
      next.set("row", String(resultId));
    }, "push");
  }

  return (
    <main className="h-full min-h-0">
      <TabLayout>
        <TabSplit
          flush
          mobileDetail
          resizeKey="sales.auctionResults"
          columns="lg:grid-cols-[minmax(20rem,0.8fr)_minmax(0,1.2fr)]"
        >
          <section
            className="flex min-h-0 min-w-0 flex-col"
            aria-label="경매 결과 목록"
          >
            <DataTable
              pageList
              title="경매 결과"
              actions={
                <CollectedAuctionAutoMatch
                  enabled={groups.data?.sourceConfigured === true}
                />
              }
              totalLabel={
                groups.data?.sourceConfigured
                  ? `${totalElements.toLocaleString("ko-KR")}건`
                  : undefined
              }
              settingsKey="sales.faxAuctionResultGroups"
              columns={groupColumns}
              getRowId={groupKey}
              data={items}
              pageIndex={page}
              pageSize={size}
              pageSizeOptions={groupPageSizes}
              totalPages={totalPages}
              onPageChange={(value) => {
                write((url) => {
                  url.set("page", String(value));
                  groupDetailParams.forEach((key) => url.delete(key));
                }, "push");
              }}
              onPageSizeChange={groupList.changePageSize}
              isLoading={groups.isPending}
              errorMessage={groups.error?.message}
              emptyMessage={
                groups.data?.sourceConfigured === false
                  ? "팩스 수집 연동이 설정되지 않았습니다."
                  : "수집된 경매 결과가 없습니다."
              }
              filteredEmptyMessage="조건에 맞는 경매 결과가 없습니다."
              hasAppliedFilters={
                groups.data?.sourceConfigured === true &&
                Boolean(
                  from || to || auctionHouseId || auctionNumber || reviewOnly,
                )
              }
              selectedRowId={selectedGroupKey}
              scrollToSelected
              onRowClick={selectGroup}
              mobileCard={(group) => (
                <>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-base font-bold">
                      {group.auctionHouseName ?? "경매장 미확인"}
                    </span>
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {formatShortDate(group.auctionDate ?? "날짜 미확인")}
                    </span>
                  </span>
                  <span className="mt-1.5 flex items-baseline justify-between gap-2 text-sm">
                    <span className="text-foreground-subtle">
                      결과 {group.resultCount} ·{" "}
                      <span
                        className={
                          (group.pendingCount ?? 0) > 0
                            ? "font-semibold text-info"
                            : ""
                        }
                      >
                        대기 {group.pendingCount}
                      </span>{" "}
                      ·{" "}
                      <span
                        className={
                          (group.reviewCount ?? 0) > 0
                            ? "font-semibold text-warning"
                            : ""
                        }
                      >
                        검토 {group.reviewCount}
                      </span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">
                      {numberLabel(group.totalSaleAmount)}
                    </span>
                  </span>
                </>
              )}
              toolbar={(columnSettings) => (
                <ListFilterToolbar
                  activeCount={
                    filterBadges.filter(
                      (badge) => badge.key !== "auctionNumber",
                    ).length
                  }
                  appliedBadges={filterBadges}
                  appliedKeyword={auctionNumber}
                  keyword={groupList.filters.auctionNumber}
                  loading={groups.isPending}
                  searchLabel="경매번호"
                  searchPlaceholder="경매번호 검색"
                  settingsControl={columnSettings}
                  onKeywordChange={(value) =>
                    groupList.updateFilter("auctionNumber", value)
                  }
                  onClearKeyword={() =>
                    groupList.removeFilters(["auctionNumber"])
                  }
                  onReset={groupList.reset}
                  onResetFilters={() =>
                    groupList.replaceFilters({
                      ...emptyGroupFilters(),
                      auctionNumber: groupList.filters.auctionNumber,
                    })
                  }
                  onSearch={groupList.search}
                  checkboxFilters={
                    <FilterCheck
                      label="검토 필요만"
                      checked={groupList.filters.reviewOnly}
                      onChange={(checked) =>
                        groupList.updateFilter("reviewOnly", checked)
                      }
                    />
                  }
                >
                  <FilterDateRange
                    layout="row"
                    from={groupList.filters.from}
                    to={groupList.filters.to}
                    onFromChange={(value) =>
                      groupList.updateFilter("from", value)
                    }
                    onToChange={(value) => groupList.updateFilter("to", value)}
                  />
                  <BusinessPartnerSelect
                    layout="row"
                    label="경매장"
                    auctionHouse
                    value={groupList.filters.auctionHouseId}
                    onChange={(value) =>
                      groupList.updateFilter("auctionHouseId", value)
                    }
                  />
                </ListFilterToolbar>
              )}
            />
          </section>

          <CollectedAuctionDetailPanel
            key={selectedGroupKey}
            group={selected}
            rows={resultRows}
            documentRows={documentRows.data?.items ?? []}
            selected={selectedRow}
            requested={requestedRow}
            rowRequested={rowSelection !== null}
            loading={rows.isPending}
            error={rows.error?.message}
            status={status}
            page={rowPage}
            hasNext={rows.data?.hasNext}
            onStatusChange={selectStatus}
            onRowAdded={selectAddedRow}
            onSelect={(row) =>
              write(
                (url) =>
                  url.set(
                    "row",
                    row.resultId == null ? rowKey(row) : String(row.resultId),
                  ),
                "push",
              )
            }
            onClearRow={() => write((url) => url.delete("row"))}
            onPageChange={(value) =>
              write((url) => {
                url.set("rowPage", String(value));
                url.delete("row");
              }, "push")
            }
          />
        </TabSplit>
      </TabLayout>
    </main>
  );
}
