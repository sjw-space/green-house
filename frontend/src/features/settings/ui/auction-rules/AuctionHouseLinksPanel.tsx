"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import {
  useAuctionHouseSettings,
  type AtMarket,
  type AuctionHouseSettings,
  type AuctionHouseSettingsUpdate,
} from "../../model/useAuctionHouseSettings";

const atMarketLabels: Record<AtMarket, string> = {
  GOYANG: "고양",
  BUSAN: "부산",
  YANGJAE: "양재",
  EUMSEONG: "음성",
};

/** Fax sender numbers and aT market of one auction house, saved apart from the rules. */
export function AuctionHouseLinksPanel({
  auctionHouseId,
}: {
  auctionHouseId: number;
}) {
  const { settings, save } = useAuctionHouseSettings(auctionHouseId);
  if (settings.isPending)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        팩스·aT 연결을 불러오고 있습니다.
      </p>
    );
  if (settings.error)
    return (
      <p role="alert" className="text-sm text-[#9b341e]">
        {settings.error.message}
      </p>
    );
  return (
    <LinksEditor
      key={JSON.stringify(settings.data)}
      saved={settings.data}
      saving={save.isPending}
      error={save.error?.message}
      onSave={(payload) => save.mutate(payload)}
    />
  );
}

function LinksEditor({
  saved,
  saving,
  error,
  onSave,
}: {
  saved: AuctionHouseSettings;
  saving: boolean;
  error?: string;
  onSave: (payload: AuctionHouseSettingsUpdate) => void;
}) {
  const [numbers, setNumbers] = useState(() => saved.senderNumbers ?? []);
  const [atMarket, setAtMarket] = useState<AtMarket | "">(saved.atMarket ?? "");
  const filled = numbers.map((number) => number.trim()).filter(Boolean);
  const changed =
    JSON.stringify(filled) !== JSON.stringify(saved.senderNumbers ?? []) ||
    atMarket !== (saved.atMarket ?? "");

  return (
    <fieldset className="space-y-3 rounded-md border border-border-subtle bg-background p-3">
      <legend className="px-1 text-sm font-semibold">팩스·aT 연결</legend>
      <div>
        <p className="text-sm font-semibold">팩스 발신 번호</p>
        <p className="text-xs text-muted-foreground">
          이 번호에서 온 경매 결과지를 수집해 이 경매장 결과로 연결합니다.
        </p>
        <ul className="mt-2 space-y-2">
          {numbers.map((number, index) => (
            <li key={index} className="flex items-center gap-2">
              <Input
                aria-label={`팩스 발신 번호 ${index + 1}`}
                inputMode="tel"
                className="max-w-60"
                value={number}
                onChange={(event) =>
                  setNumbers(
                    numbers.map((value, i) =>
                      i === index ? event.target.value : value,
                    ),
                  )
                }
              />
              <Button
                type="button"
                variant="outline"
                className="h-10"
                aria-label={`팩스 발신 번호 ${index + 1} 삭제`}
                onClick={() =>
                  setNumbers(numbers.filter((_, i) => i !== index))
                }
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
        {numbers.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            등록된 번호가 없어 이 경매장의 팩스 결과는 수집되지 않습니다.
          </p>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="mt-2 h-10"
          disabled={numbers.length >= 10}
          onClick={() => setNumbers([...numbers, ""])}
        >
          <Plus aria-hidden="true" />
          번호 추가
        </Button>
      </div>
      <label className="block max-w-60">
        <span className="text-sm font-semibold">aT 시장</span>
        <NativeSelect
          className="mt-1 w-full"
          value={atMarket}
          onChange={(event) => setAtMarket(event.target.value as AtMarket | "")}
        >
          <option value="">연결 안 함</option>
          {Object.entries(atMarketLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </label>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {error ? (
          <p
            role="alert"
            className="mr-auto text-sm font-semibold text-[#9b341e]"
          >
            {error}
          </p>
        ) : null}
        <Button
          type="button"
          className="h-10"
          disabled={saving || !changed}
          onClick={() =>
            onSave({
              senderNumbers: filled,
              atMarket: atMarket === "" ? undefined : atMarket,
            })
          }
        >
          {saving ? "저장 중" : "연결 저장"}
        </Button>
      </div>
    </fieldset>
  );
}
