export const PHOTO_EXTRACTION_BATCH_SIZE = 5;

/** Preserve list order and finish each conversation turn before starting the next. */
export async function runPhotoExtractionBatches<T>(
  targets: readonly T[],
  signal: AbortSignal,
  extract: (
    batch: T[],
    batchIndex: number,
    batchCount: number,
  ) => Promise<void>,
) {
  const batchCount = Math.ceil(targets.length / PHOTO_EXTRACTION_BATCH_SIZE);
  for (let index = 0; index < batchCount; index++) {
    if (signal.aborted) return;
    const start = index * PHOTO_EXTRACTION_BATCH_SIZE;
    await extract(
      targets.slice(start, start + PHOTO_EXTRACTION_BATCH_SIZE),
      index + 1,
      batchCount,
    );
  }
}

/**
 * Eligibility is local draft state; completed or unresolved saves are never reread in bulk, and
 * neither is a document the person already typed into.
 */
export function pendingPhotoDocuments<
  T extends {
    parentId: string | null;
    read: string;
    save: string;
    pendingPayload: unknown;
  },
>(entries: readonly T[], edited: (entry: T) => boolean = () => false): T[] {
  return entries.filter(
    (entry) =>
      entry.parentId !== null &&
      ["waiting", "failed"].includes(entry.read) &&
      entry.save === "draft" &&
      !entry.pendingPayload &&
      !edited(entry),
  );
}

/** Conversations live only in backend memory, so a restart or 30 idle minutes drops them. */
export function isExpiredPhotoSession(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "AI_SESSION_EXPIRED"
  );
}

/** Each request resends its photos, so a dropped conversation is replaced once instead of losing unsaved drafts. */
export async function withRenewedPhotoSession<T>(
  sessionId: string,
  renew: () => Promise<string>,
  request: (sessionId: string) => Promise<T>,
) {
  try {
    return await request(sessionId);
  } catch (error) {
    if (!isExpiredPhotoSession(error)) throw error;
    return request(await renew());
  }
}
