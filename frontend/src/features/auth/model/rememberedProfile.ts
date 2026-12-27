const PROFILE_KEY = "gms.auth.profile";

/** The profile this browser chose last; picked again after the next sign-in. */
export function rememberedProfile() {
  try {
    return window.localStorage.getItem(PROFILE_KEY);
  } catch {
    return null;
  }
}

export function rememberProfile(profileId: string) {
  try {
    window.localStorage.setItem(PROFILE_KEY, profileId);
  } catch {
    // Private mode: the person picks again next time.
  }
}
