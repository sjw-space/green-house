"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { renameProfile } from "../api/authApi";
import { MAX_PROFILE_NAME, profileNameToSave } from "../lib/profileName";
import { authQueryKeys } from "../model/authQueryKeys";
import { useCurrentUser } from "../model/useCurrentUser";

/** Changes the name of the profile in use. Other people's names are changed from their profile. */
export function ProfileNameSection() {
  const user = useCurrentUser();
  const currentName = user.data?.displayName ?? null;

  return (
    <section className="shrink-0 rounded-md border border-[#d7ddd4] bg-white p-5 shadow-sm">
      <h2 className="text-xl font-semibold">프로필</h2>
      <p className="mt-1 text-sm break-keep text-[#5c6a60]">
        메뉴와 프로필 선택 화면에 보이는 이름입니다. 내 이름만 바꿀 수 있습니다.
      </p>
      <div className="mt-5 flex max-w-[26rem] flex-col gap-2">
        {currentName ? (
          <ProfileNameForm currentName={currentName} />
        ) : user.isPending ? (
          <p className="text-sm text-muted-foreground">확인 중…</p>
        ) : (
          <InlineError>프로필을 불러오지 못했습니다.</InlineError>
        )}
      </div>
    </section>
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
      <label className="text-sm font-semibold" htmlFor="profile-name">
        내 이름
      </label>
      <div className="flex gap-2 max-sm:flex-col max-sm:gap-3">
        <Input
          id="profile-name"
          className="h-11 text-base"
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
          className="h-11 px-5"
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
