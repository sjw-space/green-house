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
        <div className="flex max-w-[26rem] flex-col gap-2 max-lg:max-w-none max-lg:p-3">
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
      {/* Phones: one box with the name of the field in it, and the button below. */}
      <div className="flex gap-2 max-lg:flex-col max-lg:gap-3">
        <div className="contents max-lg:flex max-lg:items-center max-lg:rounded-sm max-lg:border max-lg:border-input max-lg:focus-within:border-primary max-lg:focus-within:ring-1 max-lg:focus-within:ring-primary">
          <label
            className="w-23 shrink-0 pl-3 text-[0.9375rem] text-muted-foreground lg:hidden"
            htmlFor={FIELD_ID}
          >
            내 이름
          </label>
          <Input
            id={FIELD_ID}
            className="max-lg:h-12 max-lg:border-0 max-lg:text-base max-lg:ring-0! lg:h-8 lg:text-sm"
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
        </div>
        <Button
          className="max-lg:h-11 max-lg:text-[0.9375rem]"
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
        <p className="text-sm text-primary" role="status">
          이름을 바꿨습니다.
        </p>
      ) : null}
    </form>
  );
}
