"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { UserRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getProfiles, selectProfile } from "../api/authApi";
import { profileToReuse, safeNextPath } from "../lib/profileChoice";
import { authQueryKeys } from "../model/authQueryKeys";
import { rememberProfile, rememberedProfile } from "../model/rememberedProfile";

/**
 * "Who is using this?" after a shared sign-in. The browser's last profile is picked again without
 * asking unless the person came here to switch.
 */
export function ProfileSelectPage({
  currentProfileId,
  onBeforeSwitch,
}: {
  /** The profile this session acts as now; null right after signing in. */
  currentProfileId: string | null;
  /** Runs before acting as another profile, e.g. to stop the previous person's phone pushes. */
  onBeforeSwitch?: () => Promise<void>;
}) {
  const searchParams = useSearchParams();
  const switching = searchParams.get("switch") === "1";
  const next = safeNextPath(searchParams.get("next"));
  const profiles = useQuery({
    queryKey: authQueryKeys.profiles,
    queryFn: getProfiles,
  });
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const reused = useRef(false);

  async function choose(profileId: string) {
    setPendingId(profileId);
    setErrorMessage(null);
    try {
      if (currentProfileId && currentProfileId !== profileId) {
        // Best effort: switching goes ahead whatever happens here.
        await onBeforeSwitch?.().catch(() => undefined);
      }
      await selectProfile(profileId);
      rememberProfile(profileId);
      // A full load drops everything cached for the previous profile.
      window.location.assign(next);
    } catch (error) {
      setPendingId(null);
      setErrorMessage(
        error instanceof Error ? error.message : "프로필을 바꾸지 못했습니다.",
      );
    }
  }

  const reuse = profiles.data
    ? profileToReuse(profiles.data, rememberedProfile(), switching)
    : null;
  useEffect(() => {
    if (!reuse || reused.current) return;
    reused.current = true;
    void choose(reuse);
    // choose is recreated each render; the ref keeps this to one call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reuse]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted px-4">
      <section className="w-full max-w-sm rounded-lg border border-[#d7ddd4] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Image src="/flower.png" alt="Logo" width={44} height={44} />
          <div>
            <h1 className="text-xl font-semibold text-[#123524]">
              누가 사용하나요?
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              알림 읽음과 기록이 고른 사람 이름으로 남습니다.
            </p>
          </div>
        </div>

        {profiles.isPending || (reuse && !errorMessage) ? (
          <p className="mt-6 text-base text-muted-foreground">
            프로필을 여는 중…
          </p>
        ) : profiles.isError ? (
          <p className="mt-6 rounded-md bg-destructive-soft px-3 py-2 text-sm text-[#b42318]">
            프로필 목록을 불러오지 못했습니다. 새로고침해 주세요.
          </p>
        ) : (
          <ul className="mt-6 space-y-3">
            {profiles.data.map((profile) => (
              <li key={profile.id}>
                <button
                  type="button"
                  disabled={pendingId != null}
                  onClick={() => void choose(profile.id)}
                  aria-current={
                    profile.id === currentProfileId ? "true" : undefined
                  }
                  className="flex w-full items-center gap-3 rounded-md border border-[#d7ddd4] px-4 py-4 text-left text-lg font-semibold text-[#123524] hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60 aria-[current=true]:border-[#0f8f45]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#dcefe1] text-[#0f8f45]">
                    <UserRound className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {profile.displayName}
                  </span>
                  {pendingId === profile.id ? (
                    <span className="text-sm font-medium text-muted-foreground">
                      여는 중
                    </span>
                  ) : profile.id === currentProfileId ? (
                    <span className="text-sm font-medium text-[#0f8f45]">
                      사용 중
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}

        {errorMessage ? (
          <p className="mt-4 rounded-md bg-destructive-soft px-3 py-2 text-sm text-[#b42318]">
            {errorMessage}
          </p>
        ) : null}
      </section>
    </main>
  );
}
