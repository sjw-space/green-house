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
    <fieldset className="rounded-md border border-border-subtle bg-background px-3 pt-1 pb-2">
      <legend className="px-1 text-sm font-semibold">팩스·aT 연결</legend>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              팩스 발신 번호
            </span>{" "}
            · 이 번호에서 온 결과지를 이 경매장 결과로 수집합니다.
          </p>
          <ul className="mt-1 flex flex-wrap items-center gap-1.5">
            {numbers.map((number, index) => (
              <li key={index} className="flex items-center gap-1">
                <Input
                  aria-label={`팩스 발신 번호 ${index + 1}`}
                  inputMode="tel"
                  className="h-9 w-40"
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
                  className="h-9 w-9 px-0"
                  aria-label={`팩스 발신 번호 ${index + 1} 삭제`}
                  title="삭제"
                  onClick={() =>
                    setNumbers(numbers.filter((_, i) => i !== index))
                  }
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            ))}
            {numbers.length === 0 ? (
              <li className="text-sm text-muted-foreground">
                등록된 번호가 없어 수집되지 않습니다.
              </li>
            ) : null}
            <li>
              <Button
                type="button"
                variant="outline"
                className="h-9"
                disabled={numbers.length >= 10}
                onClick={() => setNumbers([...numbers, ""])}
              >
                <Plus aria-hidden="true" />
                번호 추가
              </Button>
            </li>
          </ul>
        </div>
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold">aT 시장</span>
          <NativeSelect
            className="h-9 w-32"
            value={atMarket}
            onChange={(event) =>
              setAtMarket(event.target.value as AtMarket | "")
            }
          >
            <option value="">연결 안 함</option>
            {Object.entries(atMarketLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </label>
        <Button
          type="button"
          className="h-9"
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
      {error ? (
        <p role="alert" className="mt-1 text-sm font-semibold text-[#9b341e]">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
