"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { COMMON_ROUTES } from "@/shared/config/routes";
import { InlineError } from "@/shared/ui/InlineError";
import { describeNotification } from "../lib/notificationView";
import { useMarkNotificationRead } from "../model/useNotifications";
import { useNotificationRenderers } from "./NotificationRenderersProvider";

/**
 * Where a tapped phone notification lands: marks it read and moves on to the screen it points
 * at, the same way a tap in the header panel does.
 */
export function NotificationOpenPage({ id }: { id: number }) {
  const router = useRouter();
  const markRead = useMarkNotificationRead();
  const renderers = useNotificationRenderers();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    markRead.mutate(id, {
      onSuccess: (item) => {
        const href = describeNotification(item, renderers).href;
        router.replace(href ?? COMMON_ROUTES.home);
      },
    });
  }, [id, markRead, renderers, router]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
      {markRead.isError ? (
        <>
          <InlineError>
            알림을 찾을 수 없습니다. 이미 정리된 알림일 수 있습니다.
          </InlineError>
          <Link
            className="text-base font-medium text-accent-foreground underline"
            href={COMMON_ROUTES.home}
          >
            대시보드로 가기
          </Link>
        </>
      ) : (
        <p className="text-base text-muted-foreground">알림을 여는 중…</p>
      )}
    </div>
  );
}
