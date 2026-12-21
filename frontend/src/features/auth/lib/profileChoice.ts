import type { AuthProfile } from "../api/authApi";

/**
 * The profile to pick without asking: the one this browser used last, unless the person asked to
 * switch or it is no longer configured.
 */
export function profileToReuse(
  profiles: readonly AuthProfile[],
  remembered: string | null,
  switching: boolean,
): string | null {
  if (switching || !remembered) return null;
  return profiles.some((profile) => profile.id === remembered)
    ? remembered
    : null;
}

/** Only same-site paths, so a crafted link cannot send the person elsewhere after choosing. */
export function safeNextPath(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
