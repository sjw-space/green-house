"use client";

import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import { SettingRow, SettingSection } from "@/shared/ui/SettingRows";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { notificationTypeName } from "../lib/notificationView";
import type { PushAvailability } from "../lib/pushSupport";
import {
  PushPermissionError,
  usePushDevice,
  usePushPreferences,
} from "../model/usePushDevice";
import { PushStatus } from "./PushStatus";
import { useNotificationRenderers } from "./NotificationRenderersProvider";

const UNAVAILABLE: Record<Exclude<PushAvailability, "supported">, string> = {
  insecure: "보안 연결(HTTPS)로 접속한 화면에서만 알림을 켤 수 있습니다.",
  unsupported: "이 브라우저는 휴대폰 알림을 지원하지 않습니다.",
  "install-required":
    "아이폰·아이패드는 Safari 공유 메뉴에서 '홈 화면에 추가'한 뒤, 홈 화면의 GMS 앱을 열어 알림을 켜 주세요.",
  blocked:
    "이 기기에서 GMS 알림이 차단되어 있습니다. 브라우저나 휴대폰 설정에서 알림을 허용한 뒤 다시 열어 주세요.",
};

/**
 * Turns Web Push on or off for this browser, sends a test push and chooses the types the user's
 * devices receive. `username` is the signed-in account; null when authentication is off.
 */
export function PushSettingsSection({ username }: { username: string | null }) {
  const { config, availability, loading, subscribed, enable, disable, test } =
    usePushDevice(username);
  const quiet =
    config.data && config.data.quietStart !== config.data.quietEnd
      ? config.data
      : null;
  const busy = enable.isPending || disable.isPending;

  return (
    <SettingSection
      title="휴대폰 알림"
      description="경매 결과 도착처럼 확인이 필요한 일이 생기면 이 기기로 알림을 보냅니다."
    >
      <div className="flex min-h-13 items-center justify-between gap-2 border-b border-border-subtle px-3 lg:hidden">
        <span className="text-base">이 기기로 받기</span>
        <span className="text-sm text-muted-foreground">
          <PushStatus username={username} />
        </span>
      </div>
      <SettingRow label="이 기기" help="기기마다 따로 켜야 합니다.">
        <div className="flex flex-col gap-3 max-lg:px-3 max-lg:py-3 lg:min-h-8 lg:justify-center">
          {config.isError ? (
            <InlineError>알림 설정을 불러오지 못했습니다.</InlineError>
          ) : loading || config.isPending ? (
            <p className="text-sm text-muted-foreground">확인 중…</p>
          ) : !config.data.enabled ? (
            <p className="text-sm">이 서버는 휴대폰 알림을 보내지 않습니다.</p>
          ) : !username ? (
            <p className="text-sm">
              로그인한 계정에서만 알림을 받을 수 있습니다.
            </p>
          ) : availability && availability !== "supported" && !subscribed ? (
            <div className="text-sm lg:flex lg:items-baseline lg:gap-2">
              {availability === "blocked" ? (
                <StatusBadge tone="orange" className="max-lg:hidden">
                  차단됨
                </StatusBadge>
              ) : null}
              <p className="break-keep">{UNAVAILABLE[availability]}</p>
            </div>
          ) : subscribed ? (
            <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
              <p className="text-sm max-lg:hidden">
                이 기기에서 알림을 받고 있습니다.
              </p>
              <div className="flex flex-wrap gap-2 max-lg:*:flex-1 lg:gap-3">
                <Button
                  className="max-lg:h-11 max-lg:text-[0.9375rem]"
                  variant="outline"
                  type="button"
                  disabled={test.isPending}
                  onClick={() => test.mutate()}
                >
                  {test.isPending ? "보내는 중…" : "테스트 알림 보내기"}
                </Button>
                <Button
                  className="max-lg:h-11 max-lg:text-[0.9375rem]"
                  variant="outline"
                  type="button"
                  disabled={busy}
                  onClick={() => disable.mutate()}
                >
                  {disable.isPending ? "끄는 중…" : "이 기기 알림 끄기"}
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <Button
                className="max-lg:h-11 max-lg:w-full max-lg:text-[0.9375rem]"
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
          <p className="text-sm break-keep text-muted-foreground lg:hidden">
            기기마다 따로 켜야 합니다.
            {quiet
              ? ` ${quiet.quietStart}부터 ${quiet.quietEnd} 사이에 생긴 알림은 ${quiet.quietEnd}에 보냅니다.`
              : null}
          </p>
        </div>
      </SettingRow>

      {config.data?.enabled && username ? <PushTypeSettings /> : null}
      {quiet ? (
        <div className="max-lg:hidden">
          <SettingRow
            label="보내지 않는 시간"
            help={`이 사이에 생긴 알림은 ${quiet.quietEnd}에 보냅니다.`}
          >
            <p className="text-sm leading-8 tabular-nums">
              {quiet.quietStart} ~ {quiet.quietEnd}
            </p>
          </SettingRow>
        </div>
      ) : null}
    </SettingSection>
  );
}

/** Per-type push switch for the account. Muted types still appear in the header panel. */
function PushTypeSettings() {
  const { preferences, update } = usePushPreferences(true);
  const renderers = useNotificationRenderers();

  return (
    <fieldset
      aria-label="받을 알림"
      className="max-lg:border-t max-lg:border-border-strong lg:border-b lg:border-border-subtle"
      disabled={update.isPending}
    >
      <p className="flex min-h-12 items-center gap-2 border-b border-border px-3 lg:hidden">
        <span className="text-base font-semibold">받을 알림</span>
        <span className="text-sm text-muted-foreground">
          내 계정의 모든 기기에 적용
        </span>
      </p>
      <SettingRow
        label="받을 알림"
        help="끈 알림은 휴대폰으로 오지 않고 화면 위쪽 알림에서만 볼 수 있습니다. 내 계정의 모든 기기에 적용됩니다."
      >
        {preferences.isError ? (
          <InlineError className="max-lg:m-3">
            받을 알림 설정을 불러오지 못했습니다.
          </InlineError>
        ) : preferences.isPending ? (
          <p className="text-sm text-muted-foreground max-lg:p-3 lg:leading-8">
            확인 중…
          </p>
        ) : preferences.data.types.length === 0 ? (
          <p className="text-sm max-lg:p-3 lg:leading-8">
            이 계정이 받는 알림이 아직 없습니다.
          </p>
        ) : (
          <div className="flex flex-col lg:flex-row lg:flex-wrap lg:gap-x-6">
            {preferences.data.types.map((preference) => (
              <label
                key={preference.type}
                className="flex items-center gap-2 max-lg:min-h-13 max-lg:border-b max-lg:border-border-subtle max-lg:px-3 max-lg:text-base lg:min-h-8 lg:text-sm"
              >
                <input
                  checked={preference.enabled}
                  className="size-4 accent-primary max-lg:size-5.5"
                  type="checkbox"
                  onChange={(event) =>
                    update.mutate({
                      type: preference.type,
                      on: event.target.checked,
                    })
                  }
                />
                {notificationTypeName(preference.type, renderers)}
              </label>
            ))}
          </div>
        )}
        {update.error ? (
          <InlineError className="max-lg:m-3">
            받을 알림 설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.
          </InlineError>
        ) : null}
      </SettingRow>
      <p className="px-3 py-3 text-sm break-keep text-muted-foreground lg:hidden">
        끈 알림도 화면 위쪽 알림에서는 볼 수 있습니다.
      </p>
    </fieldset>
  );
}
