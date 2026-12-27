/**
 * A form draft as text, to tell whether it differs from what the editing started with. Empty text
 * and a missing value count as the same, and so does the order of the fields.
 */
export function draftSnapshot(draft: unknown) {
  return JSON.stringify(draft, (_key, value: unknown) => {
    if (value === "" || value == null) return undefined;
    if (typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(
      Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
    );
  });
}
