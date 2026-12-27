"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { UserRound } from "lucide-react";
import { getCurrentUser, type AuthenticatedUser } from "../api/authApi";
import { LogoutButton } from "./LogoutButton";

function getRoleLabel(role: AuthenticatedUser["role"]) {
  if (role === "ADMIN") {
    return "관리자";
  }
  return role === "DEMO" ? "데모 사용자" : "작업자";
}

export function SessionUserPanel({
  demoMode,
  onBeforeLogout,
  variant = "sidebar",
}: {
  demoMode: boolean;
  /** Runs before the session ends, e.g. to stop pushes to this device. */
  onBeforeLogout?: () => Promise<void>;
  /** drawer: the phone menu, with buttons large enough to tap. */
  variant?: "sidebar" | "drawer";
}) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);

  useEffect(() => {
    let mounted = true;

    getCurrentUser().then((currentUser) => {
      if (mounted) {
        setUser(currentUser);
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  if (variant === "drawer") {
    return (
      <div className="mt-auto flex min-w-0 flex-col gap-2 border-t border-white/15 px-1 pt-3">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-primary-strong">
            <UserRound className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#c8d8cd]">
              {user ? getRoleLabel(user.role) : "권한 확인 중"}
            </p>
            <p className="truncate text-sm font-semibold text-white">
              {user?.displayName ?? user?.username ?? "로그인 계정"}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {user?.displayName ? (
            <Link
              href={"/profiles?switch=1" as Route}
              className="flex h-11 items-center justify-center rounded-md bg-white/12 px-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-white/15"
            >
              프로필 바꾸기
            </Link>
          ) : null}
          {demoMode ? null : (
            <div className={user?.displayName ? undefined : "col-span-2"}>
              <LogoutButton variant="drawer" onBeforeLogout={onBeforeLogout} />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-auto min-w-0 border-t border-white/10 pt-3">
      <div className="min-w-0 overflow-hidden rounded-md bg-white/8 p-3 text-[#dcebe0]">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10">
            <UserRound className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold whitespace-nowrap text-white">
              {user?.displayName ?? user?.username ?? "로그인 계정"}
            </p>
            <p className="mt-0.5 truncate text-xs whitespace-nowrap text-[#b9cbbf]">
              {user ? getRoleLabel(user.role) : "권한 확인 중"}
            </p>
          </div>
        </div>

        {user?.displayName ? (
          <Link
            href={"/profiles?switch=1" as Route}
            className="mt-3 flex h-8 w-full items-center justify-center overflow-hidden rounded-md bg-white/10 px-2 text-xs font-medium whitespace-nowrap text-white hover:bg-white/15"
          >
            프로필 바꾸기
          </Link>
        ) : null}
        {demoMode ? null : (
          <LogoutButton variant="sidebar" onBeforeLogout={onBeforeLogout} />
        )}
      </div>
    </div>
  );
}
