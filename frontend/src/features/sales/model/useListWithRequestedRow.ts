import { useEffect } from "react";
import {
  useQuery,
  type QueryKey,
  type UseQueryOptions,
} from "@tanstack/react-query";
import type { Page } from "@/shared/api/page";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { hasFilterConditions } from "@/shared/ui/listFilterBadges";
import {
  opensOnRowPage,
  pageOfPosition,
  requestedListPage,
} from "../lib/requestedListPage";
import type { SelectableRouteState } from "../lib/salesRouteParams";

/**
 * A page list that shows the row the URL names, whichever page it is on. The row's position is
 * read only when the URL has no page or the row is not on it, and the page found goes to the URL.
 */
export function useListWithRequestedRow<
  Filters extends Record<string, string | boolean>,
  Row extends { id: number },
  ListKey extends QueryKey,
  PositionKey extends QueryKey,
>({
  routeState,
  selectedId,
  listQuery,
  positionQuery,
}: {
  routeState: SelectableRouteState<Filters>;
  /** The row in the URL; null when the list picks its first row on its own. */
  selectedId: number | null;
  listQuery: (
    page: number,
  ) => UseQueryOptions<Page<Row>, Error, Page<Row>, ListKey>;
  positionQuery: (
    id: number,
  ) => UseQueryOptions<
    { position: number },
    Error,
    { position: number },
    PositionKey
  >;
}) {
  const write = useUrlSearchParamsWriter();
  const { pageInUrl, size } = routeState;
  const filtered = hasFilterConditions(routeState.filters);
  const opensOnRow = opensOnRowPage({ selectedId, pageInUrl, filtered });
  const opening = useQuery({
    ...positionQuery(selectedId ?? 0),
    enabled: opensOnRow,
  });
  const waiting = opensOnRow && opening.isPending;
  const page =
    opensOnRow && opening.data
      ? pageOfPosition(opening.data.position, size)
      : routeState.page;

  const list = useQuery({ ...listQuery(page), enabled: !waiting });
  const listed =
    list.data?.content.some((row) => row.id === selectedId) ?? false;
  const missing =
    selectedId != null &&
    !filtered &&
    !listed &&
    list.isSuccess &&
    !list.isFetching;
  const search = useQuery({
    ...positionQuery(selectedId ?? 0),
    enabled: missing,
  });
  const target = requestedListPage({
    listed,
    filtered,
    position: missing && !search.isFetching ? search.data?.position : undefined,
    size,
    page,
  });

  const urlPage = target ?? (opensOnRow && opening.data ? page : null);
  useEffect(() => {
    if (urlPage === null) return;
    write((params) => params.set("page", String(urlPage)));
  }, [urlPage, write]);

  return { list, page, loading: waiting || list.isFetching };
}
