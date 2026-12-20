"use client";

import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import type { PushAvailability } from "../lib/pushSupport";
import { PushPermissionError, usePushDevice } from "../model/usePushDevice";

const UNAVAILABLE: Record<Exclude<PushAvailability, "supported">, string> = {
  insecure: "보안 연결(HTTPS)로 접속한 화면에서만 알림을 켤 수 있습니다.",
  unsupported: "이 브라우저는 휴대폰 알림을 지원하지 않습니다.",
  "install-required":
    "아이폰·아이패드는 Safari 공유 메뉴에서 '홈 화면에 추가'한 뒤, 홈 화면의 GMS 앱을 열어 알림을 켜 주세요.",
  blocked:
    "이 기기에서 GMS 알림이 차단되어 있습니다. 브라우저나 휴대폰 설정에서 알림을 허용한 뒤 다시 열어 주세요.",
};

/** Turns Web Push on or off for this browser and sends a test push. */
export function PushSettingsSection() {
  const { config, availability, loading, subscribed, enable, disable, test } =
    usePushDevice();
  const quiet =
    config.data && config.data.quietStart !== config.data.quietEnd
      ? `${config.data.quietStart}부터 ${config.data.quietEnd} 사이에 생긴 알림은 ${config.data.quietEnd}에 보냅니다.`
      : null;
  const busy = enable.isPending || disable.isPending;

  return (
    <section className="shrink-0 rounded-md border border-[#d7ddd4] bg-white p-5 shadow-sm">
      <h2 className="text-xl font-semibold">휴대폰 알림</h2>
      <p className="mt-1 text-sm text-[#5c6a60]">
        경매 결과 도착처럼 확인이 필요한 일이 생기면 이 기기로 알림을 보냅니다.
        기기마다 따로 켜야 합니다.
        {quiet ? ` ${quiet}` : null}
      </p>

      <div className="mt-5 flex flex-col gap-3">
        {config.isError ? (
          <InlineError>알림 설정을 불러오지 못했습니다.</InlineError>
        ) : loading || config.isPending ? (
          <p className="text-sm text-muted-foreground">확인 중…</p>
        ) : !config.data.enabled ? (
          <p className="text-sm">이 서버는 휴대폰 알림을 보내지 않습니다.</p>
        ) : availability && availability !== "supported" && !subscribed ? (
          <p className="text-sm">{UNAVAILABLE[availability]}</p>
        ) : subscribed ? (
          <>
            <p className="text-base font-semibold text-[#246b38]">
              이 기기에서 알림을 받고 있습니다.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                className="h-11"
                type="button"
                disabled={test.isPending}
                onClick={() => test.mutate()}
              >
                {test.isPending ? "보내는 중…" : "테스트 알림 보내기"}
              </Button>
              <Button
                className="h-11"
                variant="outline"
                type="button"
                disabled={busy}
                onClick={() => disable.mutate()}
              >
                {disable.isPending ? "끄는 중…" : "이 기기 알림 끄기"}
              </Button>
            </div>
          </>
        ) : (
          <div>
            <Button
              className="h-11"
              type="button"
              disabled={busy}
              onClick={() => enable.mutate()}
            >
              {enable.isPending ? "켜는 중…" : "이 기기에서 알림 받기"}
            </Button>
          </div>
        )}

        {test.data ? (
          <p className="text-sm" role="status">
            {test.data.delivered > 0
              ? `테스트 알림을 보냈습니다. 잠시 뒤 이 기기에 알림이 오는지 확인하세요.`
              : "테스트 알림을 보내지 못했습니다. 알림을 껐다가 다시 켜 주세요."}
          </p>
        ) : null}
        {enable.error ? (
          <InlineError>
            {enable.error instanceof PushPermissionError
              ? "알림 권한을 허용해야 알림을 받을 수 있습니다."
              : "알림을 켜지 못했습니다. 잠시 후 다시 시도해 주세요."}
          </InlineError>
        ) : null}
        {disable.error || test.error ? (
          <InlineError>
            요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.
          </InlineError>
        ) : null}
      </div>
    </section>
  );
}
