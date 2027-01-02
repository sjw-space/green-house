"use client";

import { LogOut } from "lucide-react";
import { logout } from "../api/authApi";

type LogoutButtonProps = {
  variant?: "header" | "sidebar" | "drawer";
  onBeforeLogout?: () => Promise<void>;
};

export function LogoutButton({
  variant = "header",
  onBeforeLogout,
}: LogoutButtonProps) {
  async function handleLogout() {
    try {
      // Best effort: the logout goes ahead whatever happens here.
      await onBeforeLogout?.().catch(() => undefined);
      await logout();
    } finally {
      document.cookie = "JSESSIONID=; Path=/; Max-Age=0; SameSite=Lax";
      window.location.assign("/login");
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className={
        variant === "sidebar"
          ? "mt-3 flex h-8 w-full items-center justify-center gap-1 overflow-hidden rounded-md bg-white/10 px-2 text-xs font-medium whitespace-nowrap text-white hover:bg-white/15"
          : variant === "drawer"
            ? "flex h-11 w-full items-center justify-center gap-1.5 rounded-md border border-white/30 px-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-white/10"
            : "flex h-8 items-center gap-1 rounded-md border border-border px-2 text-xs font-medium text-muted-foreground hover:bg-panel"
      }
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      로그아웃
    </button>
  );
}
