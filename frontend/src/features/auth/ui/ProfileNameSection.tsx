"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { SettingRow, SettingSection } from "@/shared/ui/SettingRows";
import { renameProfile } from "../api/authApi";
import { MAX_PROFILE_NAME, profileNameToSave } from "../lib/profileName";
import { authQueryKeys } from "../model/authQueryKeys";
import { useCurrentUser } from "../model/useCurrentUser";

const FIELD_ID = "profile-name";

/** Changes the name of the profile in use. Other people's names are changed from their profile. */
export function ProfileNameSection() {
  const user = useCurrentUser();
  const currentName = user.data?.displayName ?? null;

  return (
    <SettingSection
      title="프로필"
      description="메뉴와 프로필 선택 화면에 보이는 이름입니다. 내 이름만 바꿀 수 있습니다."
    >
      <SettingRow label="내 이름" htmlFor={FIELD_ID}>
        <div className="flex max-w-[26rem] flex-col gap-2">
          {currentName ? (
            <ProfileNameForm currentName={currentName} />
          ) : user.isPending ? (
            <p className="text-sm leading-8 text-muted-foreground">확인 중…</p>
          ) : (
            <InlineError>프로필을 불러오지 못했습니다.</InlineError>
          )}
        </div>
      </SettingRow>
    </SettingSection>
  );
}

function ProfileNameForm({ currentName }: { currentName: string }) {
  const client = useQueryClient();
  // Null until the person types, so the field follows the saved name.
  const [draft, setDraft] = useState<string | null>(null);
  const rename = useMutation({
    mutationFn: renameProfile,
    onSuccess: (updated) => {
      client.setQueryData(authQueryKeys.me, updated);
      void client.invalidateQueries({ queryKey: authQueryKeys.profiles });
      setDraft(null);
    },
  });
  const nameToSave = profileNameToSave(draft ?? currentName, currentName);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (nameToSave && !rename.isPending) rename.mutate(nameToSave);
  }

  return (
    <form className="flex flex-col gap-2" onSubmit={submit}>
      <label className="text-sm font-semibold lg:hidden" htmlFor={FIELD_ID}>
        내 이름
      </label>
      <div className="flex gap-2 max-sm:flex-col max-sm:gap-3">
        <Input
          id={FIELD_ID}
          className="h-11 text-base lg:h-8 lg:text-sm"
          autoComplete="off"
          maxLength={MAX_PROFILE_NAME}
          value={draft ?? currentName}
          readOnly={rename.isPending}
          aria-invalid={rename.isError || undefined}
          aria-describedby={rename.isError ? "profile-name-error" : undefined}
          onChange={(event) => {
            setDraft(event.target.value);
            rename.reset();
          }}
        />
        <Button
          className="max-lg:h-11 max-lg:px-5"
          type="submit"
          disabled={!nameToSave || rename.isPending}
        >
          {rename.isPending ? "저장 중…" : "저장"}
        </Button>
      </div>
      {rename.isError ? (
        <div id="profile-name-error">
          <InlineError>{rename.error.message}</InlineError>
        </div>
      ) : null}
      {rename.isSuccess ? (
        <p className="text-sm font-semibold text-[#246b38]" role="status">
          이름을 바꿨습니다.
        </p>
      ) : null}
    </form>
  );
}
