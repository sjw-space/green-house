type SearchParamReader = Pick<URLSearchParams, "get">;

export const NOTIFICATION_TABLE_SIZES = [10, 20, 50];
const DEFAULT_TABLE_SIZE = 20;

export type NotificationRoute = {
  /** Zero-based, as the API counts. */
  page: number;
  size: number;
  /** The notification picked; null shows the first of the page. */
  id: number | null;
};

/** List page and picked notification of `/notifications` on wide screens. */
export function readNotificationRoute(
  params: SearchParamReader,
): NotificationRoute {
  const size = Number(params.get("size"));
  return {
    page: readWhole(params.get("page"), 0) ?? 0,
    size: NOTIFICATION_TABLE_SIZES.includes(size) ? size : DEFAULT_TABLE_SIZE,
    id: readWhole(params.get("id"), 1),
  };
}

export function writeNotificationRoute(
  params: URLSearchParams,
  { page, size, id }: NotificationRoute,
) {
  const values = {
    page: page === 0 ? null : page,
    size: size === DEFAULT_TABLE_SIZE ? null : size,
    id,
  };
  for (const [name, value] of Object.entries(values))
    if (value === null) params.delete(name);
    else params.set(name, String(value));
}

function readWhole(value: string | null, minimum: number) {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum ? parsed : null;
}
