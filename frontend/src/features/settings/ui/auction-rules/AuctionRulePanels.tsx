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
  DeleteRowButton,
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
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4 rounded-md border border-border-subtle bg-background px-3 py-2">
        <p className="text-sm">
          <span className="font-semibold">경매 회차 상한</span>
          <span className="ml-2 text-xs text-muted-foreground">
            매칭 후보와 유찰 추정에 함께 적용
          </span>
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-8 w-8 px-0"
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
            className="w-12 text-center font-semibold"
          >
            {draft.maxRounds}회
          </output>
          <Button
            type="button"
            variant="outline"
            className="h-8 w-8 px-0"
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
              "-mb-px inline-flex h-9 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold",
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
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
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
    <div className="space-y-3">
      <label className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-sm font-semibold">결과지 양식</span>
        <NativeSelect
          aria-label={`${houseName} 결과지 양식`}
          className="h-9 w-36 bg-white"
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
          음성형·양재형과 같을 때 고릅니다. 미지원은 자동 매칭하지 않습니다.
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
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.3fr)]">
        <fieldset className="flex flex-col rounded-md border border-border-subtle bg-background px-3 pt-1 pb-2">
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
        <fieldset className="space-y-1 rounded-md border border-border-subtle bg-background px-3 pt-1 pb-2">
          <legend className="px-1 text-sm font-semibold">
            규격 열 읽는 순서
          </legend>
          {market.gradeSlots.map((slot, index) => (
            <label key={index} className="flex items-center gap-2 text-sm">
              <span className="w-10 shrink-0 font-semibold">
                {index + 1}순위
              </span>
              <NativeSelect
                aria-label={`${houseName} 규격 열 ${index + 1}순위`}
                className="h-8 bg-white"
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
        <fieldset className="space-y-1.5 rounded-md border border-border-subtle bg-background px-3 pt-1 pb-2">
          <legend className="px-1 text-sm font-semibold">상대 등급</legend>
          <p className="text-xs text-muted-foreground">
            결과지 등급을 낮은 것부터 적습니다. 규격 비교에서 빼고, 둘 이상이면
            단가로 높낮이를 가립니다.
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
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 id="memo-alias-heading" className="text-sm font-semibold">
            메모 별칭
          </h3>
          <p className="text-xs text-muted-foreground">
            결과지 메모를 품종으로 읽습니다. 품종을 비우면 그 메모로는 품종을
            정하지 않습니다.
          </p>
        </div>
        <div
          aria-hidden="true"
          className="mt-1.5 grid grid-cols-[8rem_minmax(0,1fr)_minmax(0,1.6fr)_2.25rem] gap-1.5 px-1 pb-0.5 text-xs font-semibold text-muted-foreground"
        >
          <span>속 (선택)</span>
          <span>메모 원문</span>
          <span>품종 (쉼표로 여러 개)</span>
          <span />
        </div>
        <ul className="space-y-1">
          {market.memoAliases.map((row, index) => (
            <li
              key={index}
              className="grid grid-cols-[8rem_minmax(0,1fr)_minmax(0,1.6fr)_2.25rem] items-center gap-1.5"
            >
              <Input
                className="h-9"
                aria-label={`메모 별칭 ${index + 1}행 속`}
                placeholder="전체"
                value={row.genus}
                onChange={(event) =>
                  updateMemo(index, { genus: event.target.value })
                }
              />
              <Input
                className="h-9"
                aria-label={`메모 별칭 ${index + 1}행 메모 원문`}
                value={row.source}
                onChange={(event) =>
                  updateMemo(index, { source: event.target.value })
                }
              />
              <Input
                className="h-9"
                aria-label={`메모 별칭 ${index + 1}행 품종`}
                placeholder="품종 없음"
                value={row.varieties}
                onChange={(event) =>
                  updateMemo(index, { varieties: event.target.value })
                }
              />
              <DeleteRowButton
                label={`메모 별칭 ${index + 1}행 삭제`}
                onClick={() =>
                  onChange({
                    ...market,
                    memoAliases: market.memoAliases.filter(
                      (_, i) => i !== index,
                    ),
                  })
                }
              />
            </li>
          ))}
        </ul>
        {market.memoAliases.length === 0 ? (
          <p className="py-1 text-sm text-muted-foreground">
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
      className="rounded-md border border-border-subtle bg-background px-3 py-2 text-sm"
    >
      <p className="font-semibold">
        이 경매장은 아직 자동 매칭을 지원하지 않습니다.
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        수집 결과는 수동으로 대사합니다. 결과지 양식이 지원되면 양식을 골라
        결과지 읽기·규격 순서·상대 등급·메모 별칭을 설정할 수 있습니다.
      </p>
    </div>
  );
}
