import type { components } from "@/shared/api/generated/openapi";
import {
  API_BASE_URL,
  createApiError,
  fetchWithClientInstance as fetch,
  requestApi,
  type ApiErrorResponse,
  type ApiResponse,
} from "@/shared/api/client";

export type AuthRole = NonNullable<
  components["schemas"]["AuthenticatedUserResponse"]["role"]
>;

export type AuthenticatedUser = {
  /** The chosen profile id, or the shared account while a profile is required. */
  username: string;
  /** Profile name; null without profiles. */
  displayName: string | null;
  role: AuthRole;
  /** Signed in with profiles configured but none chosen yet; the API answers 403 until then. */
  profileRequired: boolean;
};

export type AuthProfile = { id: string; displayName: string };

export async function login(username: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username, password }),
  });
  const payload = (await response.json()) as
    | ApiResponse<AuthenticatedUser>
    | ApiErrorResponse;

  if (!response.ok) {
    throw createApiError(response.status, payload, "로그인에 실패했습니다.");
  }

  return (payload as ApiResponse<AuthenticatedUser>).data;
}

export async function logout() {
  const response = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok && response.status !== 401 && response.status !== 403) {
    const payload = await response.json().catch(() => null);
    throw createApiError(response.status, payload, "로그아웃에 실패했습니다.");
  }
}

export async function getCurrentUser() {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    return null;
  }

  const payload =
    (await response.json()) as ApiResponse<AuthenticatedUser | null>;
  return payload.data;
}

export function getProfiles() {
  return requestApi<AuthProfile[]>(
    "/auth/profiles",
    { cache: "no-store" },
    "프로필 목록을 불러오지 못했습니다.",
  );
}

export function selectProfile(profileId: string) {
  return requestApi<AuthenticatedUser>(
    "/auth/profile",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId }),
    },
    "프로필을 바꾸지 못했습니다.",
  );
}

/** Renames the profile in use; the server refuses a name another profile has. */
export function renameProfile(displayName: string) {
  return requestApi<AuthenticatedUser>(
    "/auth/profile/name",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName }),
    },
    "이름을 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.",
  );
}

/** Server components read the signed-in user with the incoming request's cookies. */
export function getRequestUser() {
  return requestApi<AuthenticatedUser | null>("/auth/me");
}

/**
 * Work types and matching rules are ADMIN APIs. With authentication off there is no user and the
 * server allows every request, so those screens stay available.
 */
export function canManageOperations(user: AuthenticatedUser | null) {
  return user == null || user.role === "ADMIN";
}
