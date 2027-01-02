/** The least of a photo, in rem. */
const MIN_PHOTO_REM = 14;
/** The list of photos and the least of the slip beside it, in rem. */
const REST_REM = 15.25 + 24;

/** The photo's share of the window, in percent, kept so that the slip beside it has room. */
export function clampPhotoShare(
  photoWidth: number,
  totalWidth: number,
  remPx: number,
): number {
  const min = MIN_PHOTO_REM * remPx;
  const max = Math.max(min, totalWidth - REST_REM * remPx);
  const width = Math.max(min, Math.min(photoWidth, max));
  return Math.round((width / totalWidth) * 1000) / 10;
}

/** The two lists of the matching window, in rem. */
const MIN_LISTS_REM = 46;

/** The share of the two lists of the matching window, kept so that the photo beside them has room. */
export function clampMatchingListsShare(
  listsWidth: number,
  totalWidth: number,
  remPx: number,
): number {
  const max = totalWidth - MIN_PHOTO_REM * remPx;
  const min = Math.min(MIN_LISTS_REM * remPx, max);
  const width = Math.max(min, Math.min(listsWidth, max));
  return Math.round((width / totalWidth) * 1000) / 10;
}
