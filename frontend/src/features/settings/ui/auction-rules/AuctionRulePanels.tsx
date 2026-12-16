"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import {
  GRADE_FIELDS,
  RESULT_FORMS,
  emptyHouseDraft,
  type AuctionRulesDraft,
  type GradeField,
  type HouseDraft,
  type MemoRow,
  type ResultForm,
} from "../../lib/auctionRulesDraft";
import {
  AddRowButton,
  AliasRowsEditor,
  TagListEditor,
  ToggleButton,
} from "./RuleEditors";

const MIN_ROUNDS = 1;
const MAX_ROUNDS = 30;
const GRADE_LABELS: Record<GradeField, string> = {
  VARIETY_SUFFIX: "품종 코드",
  GRADE: "등급",
  MEMO: "메모",
};

const FORM_LABELS: Record<ResultForm, string> = {
  EUMSEONG: "음성형",
  YANGJAE: "양재형",
};

type CommonKind = "variety" | "genus" | "printed";

export function CommonRulesPanel({
  draft,
  onChange,
}: {
  draft: AuctionRulesDraft;
  onChange: (draft: AuctionRulesDraft) => void;
}) {
  const [kind, setKind] = useState<CommonKind>("variety");
  const kinds: { id: CommonKind; label: string; count: number }[] = [
    { id: "variety", label: "품종 별칭", count: draft.varietyAliases.length },
    { id: "genus", label: "속 별칭", count: draft.genusAliases.length },
    {
      id: "printed",
      label: "메모 확인 품종",
      count: draft.printedNames.length,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 rounded-md border border-border-subtle bg-background px-4 py-3">
        <div>
          <p className="font-semibold">경매 회차 상한</p>
          <p className="text-sm text-[#5c6a60]">
            매칭 후보와 유찰 추정에 함께 적용합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 w-10 px-0"
            aria-label="회차 줄이기"
            disabled={draft.maxRounds <= MIN_ROUNDS}
            onClick={() =>
              onChange({ ...draft, maxRounds: draft.maxRounds - 1 })
            }
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </Button>
          <output
            aria-label="경매 회차 상한"
            className="w-14 text-center text-lg font-semibold"
          >
            {draft.maxRounds}회
          </output>
          <Button
            type="button"
            variant="outline"
            className="h-10 w-10 px-0"
            aria-label="회차 늘리기"
            disabled={draft.maxRounds >= MAX_ROUNDS}
            onClick={() =>
              onChange({ ...draft, maxRounds: draft.maxRounds + 1 })
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="공통 규칙 종류"
        className="flex gap-1 border-b border-border-subtle"
      >
        {kinds.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`common-rule-tab-${item.id}`}
            aria-controls="common-rule-panel"
            aria-selected={kind === item.id}
            className={cn(
              "-mb-px inline-flex h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold",
              kind === item.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
            onClick={() => setKind(item.id)}
          >
            {item.label}
            <span className="rounded bg-neutral-soft px-1.5 text-xs">
              {item.count}
            </span>
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id="common-rule-panel"
        aria-labelledby={`common-rule-tab-${kind}`}
      >
        {kind === "variety" ? (
          <AliasRowsEditor
            label="품종 별칭"
            withGenus
            rows={draft.varietyAliases}
            onChange={(varietyAliases) =>
              onChange({ ...draft, varietyAliases })
            }
          />
        ) : kind === "genus" ? (
          <AliasRowsEditor
            label="속 별칭"
            rows={draft.genusAliases}
            onChange={(genusAliases) => onChange({ ...draft, genusAliases })}
          />
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-[#5c6a60]">
              아래 품종명이 찍힌 결과는 메모도 함께 확인해 품종을 정합니다.
            </p>
            <TagListEditor
              label="메모 확인 품종 추가"
              placeholder="품종명 입력"
              items={draft.printedNames}
              onChange={(printedNames) => onChange({ ...draft, printedNames })}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function HouseRulesPanel({
  houseName,
  house,
  onChange,
}: {
  houseName: string;
  house: HouseDraft;
  onChange: (house: HouseDraft) => void;
}) {
  return (
    <div className="space-y-5">
      <label className="flex max-w-md flex-col gap-1">
        <span className="text-sm font-semibold">결과지 양식</span>
        <NativeSelect
          aria-label={`${houseName} 결과지 양식`}
          className="bg-white"
          value={house.form}
          onChange={(event) => {
            const form = event.target.value as ResultForm | "";
            onChange(
              house.form === "" && form !== ""
                ? emptyHouseDraft(form)
                : { ...house, form },
            );
          }}
        >
          <option value="">미지원</option>
          {RESULT_FORMS.map((form) => (
            <option key={form} value={form}>
              {FORM_LABELS[form]}
            </option>
          ))}
        </NativeSelect>
        <span className="text-xs text-muted-foreground">
          결과지가 음성형·양재형과 같으면 고르고, 다르면 미지원으로 둡니다.
          미지원 경매장은 자동 매칭하지 않습니다.
        </span>
      </label>
      {house.form === "" ? (
        <UnsupportedHouseNote />
      ) : (
        <MatchingRules
          houseName={houseName}
          market={house}
          onChange={onChange}
        />
      )}
    </div>
  );
}

function MatchingRules({
  houseName,
  market,
  onChange,
}: {
  houseName: string;
  market: HouseDraft;
  onChange: (market: HouseDraft) => void;
}) {
  function updateMemo(index: number, patch: Partial<MemoRow>) {
    onChange({
      ...market,
      memoAliases: market.memoAliases.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1.1fr)]">
        <fieldset className="space-y-1 rounded-md border border-border-subtle bg-background p-3">
          <legend className="px-1 text-sm font-semibold">결과지 읽기</legend>
          <ToggleButton
            label="빈 메모 승계"
            pressed={market.inheritMemo}
            onChange={(inheritMemo) => onChange({ ...market, inheritMemo })}
          />
          <ToggleButton
            label="메모에서 품종 찾기"
            pressed={market.readMemoVariety}
            onChange={(readMemoVariety) =>
              onChange({ ...market, readMemoVariety })
            }
          />
          <ToggleButton
            label="경매번호 앞번호로 묶기"
            pressed={market.groupByNumberPrefix}
            onChange={(groupByNumberPrefix) =>
              onChange({ ...market, groupByNumberPrefix })
            }
          />
        </fieldset>
        <fieldset className="space-y-2 rounded-md border border-border-subtle bg-background p-3">
          <legend className="px-1 text-sm font-semibold">
            규격 열 읽는 순서
          </legend>
          {market.gradeSlots.map((slot, index) => (
            <label key={index} className="flex items-center gap-2 text-sm">
              <span className="w-12 shrink-0 font-semibold">
                {index + 1}순위
              </span>
              <NativeSelect
                aria-label={`${houseName} 규격 열 ${index + 1}순위`}
                className="bg-white"
                value={slot}
                onChange={(event) =>
                  onChange({
                    ...market,
                    gradeSlots: market.gradeSlots.map((current, i) =>
                      i === index
                        ? (event.target.value as GradeField | "")
                        : current,
                    ),
                  })
                }
              >
                <option value="">없음</option>
                {GRADE_FIELDS.map((field) => (
                  <option key={field} value={field}>
                    {GRADE_LABELS[field]}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ))}
        </fieldset>
        <fieldset className="space-y-2 rounded-md border border-border-subtle bg-background p-3">
          <legend className="px-1 text-sm font-semibold">상대 등급</legend>
          <p className="text-xs text-muted-foreground">
            출하 규격이 아닌 결과지 등급을 낮은 것부터 적습니다. 규격 비교에서
            빼고, 두 개 이상이면 단가로 낮은·높은 규격을 가립니다.
          </p>
          <TagListEditor
            label={`${houseName} 상대 등급 추가`}
            placeholder="등급 입력"
            items={market.relativeGrades}
            onChange={(relativeGrades) =>
              onChange({ ...market, relativeGrades })
            }
          />
        </fieldset>
      </div>

      <section aria-labelledby="memo-alias-heading">
        <h3 id="memo-alias-heading" className="text-base font-semibold">
          메모 별칭
        </h3>
        <p className="text-sm text-[#5c6a60]">
          이 경매장 결과지의 메모를 품종으로 읽습니다. 품종을 비우면 그 메모로는
          품종을 정하지 않습니다.
        </p>
        <div
          aria-hidden="true"
          className="mt-3 grid grid-cols-[10rem_minmax(0,1fr)_minmax(0,1.6fr)_4.5rem] gap-2 px-1 pb-1 text-xs font-semibold text-muted-foreground"
        >
          <span>속 (선택)</span>
          <span>메모 원문</span>
          <span>품종 (쉼표로 여러 개)</span>
          <span />
        </div>
        <ul className="space-y-2">
          {market.memoAliases.map((row, index) => (
            <li
              key={index}
              className="grid grid-cols-[10rem_minmax(0,1fr)_minmax(0,1.6fr)_4.5rem] items-center gap-2"
            >
              <Input
                aria-label={`메모 별칭 ${index + 1}행 속`}
                placeholder="전체"
                value={row.genus}
                onChange={(event) =>
                  updateMemo(index, { genus: event.target.value })
                }
              />
              <Input
                aria-label={`메모 별칭 ${index + 1}행 메모 원문`}
                value={row.source}
                onChange={(event) =>
                  updateMemo(index, { source: event.target.value })
                }
              />
              <Input
                aria-label={`메모 별칭 ${index + 1}행 품종`}
                placeholder="품종 없음"
                value={row.varieties}
                onChange={(event) =>
                  updateMemo(index, { varieties: event.target.value })
                }
              />
              <Button
                type="button"
                variant="outline"
                className="h-10"
                onClick={() =>
                  onChange({
                    ...market,
                    memoAliases: market.memoAliases.filter(
                      (_, i) => i !== index,
                    ),
                  })
                }
              >
                삭제
              </Button>
            </li>
          ))}
        </ul>
        {market.memoAliases.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            등록된 메모 별칭이 없습니다.
          </p>
        ) : null}
        <AddRowButton
          onClick={() =>
            onChange({
              ...market,
              memoAliases: [
                ...market.memoAliases,
                { genus: "", source: "", varieties: "" },
              ],
            })
          }
        />
      </section>
    </div>
  );
}

export function UnsupportedHouseNote() {
  return (
    <div
      role="note"
      className="rounded-md border border-border-subtle bg-background p-4 text-sm"
    >
      <p className="font-semibold">
        이 경매장은 아직 자동 매칭을 지원하지 않습니다.
      </p>
      <p className="mt-1 text-[#5c6a60]">
        수집 결과는 수동으로 대사합니다. 결과지 양식이 지원되면 양식을 골라
        결과지 읽기·규격 순서·상대 등급·메모 별칭을 설정할 수 있습니다.
      </p>
    </div>
  );
}
