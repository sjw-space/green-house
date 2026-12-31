/** Same limit as the server; it also refuses names other profiles use. */
export const MAX_PROFILE_NAME = 20;

/** The name to save, or null when there is nothing to save. */
export function profileNameToSave(
  draft: string,
  current: string,
): string | null {
  const name = draft.trim();
  return name === "" || name === current ? null : name;
}
