"use client";

import { Minus, Plus } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import {
  AT_MARKETS,
  type AtMarket,
  type HouseLinksDraft,
} from "../../lib/auctionHouseLinksDraft";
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
import { PhoneMemoRows, PhoneValueList } from "./PhoneRuleList";
import {
  CommonRuleSummary,
  ExampleTable,
  outcome,
  RuleHelp,
  RuleRow,
  RuleStage,
  type RuleStageId,
} from "./RuleStages";

const MIN_ROUNDS = 1;
const MAX_ROUNDS = 30;
const MAX_SENDER_NUMBERS = 10;
const GRADE_LABELS: Record<GradeField, string> = {
  VARIETY_SUFFIX: "품종 코드 뒤",
  GRADE: "등급 칸",
  MEMO: "메모 칸",
};
const FORM_LABELS: Record<ResultForm, string> = {
  EUMSEONG: "음성형",
  YANGJAE: "양재형",
};
const AT_MARKET_LABELS: Record<AtMarket, string> = {
  GOYANG: "고양",
  BUSAN: "부산",
  YANGJAE: "양재",
  EUMSEONG: "음성",
};
const EMPTY = <span className="text-muted-foreground">(빈칸)</span>;

export const COMMON_RULE_STAGES: RuleStageId[] = ["read", "find", "rounds"];

export function houseRuleStages(house: HouseDraft): RuleStageId[] {
  return house.form === ""
    ? ["collect", "rounds"]
    : ["collect", "read", "find", "split", "rounds"];
}

export function CommonRulesPanel({
  draft,
  onChange,
}: {
  draft: AuctionRulesDraft;
  onChange: (draft: AuctionRulesDraft) => void;
}) {
  return (
    <>
      <RuleStage stages={["read"]}>
        <RuleRow
          label="품종 이름 바꾸기"
          phone="list"
          count={draft.varietyAliases.length}
          alignTop
          help={
            <RuleHelp
              topic="품종 이름 바꾸기"
              when="결과지에 적힌 품종 이름을 우리 품종 이름으로 바꿔 읽습니다. 품목·품종·메모 칸 모두에 적용합니다. 속을 적으면 그 속의 줄에만 바꿉니다."
              example={
                <ExampleTable
                  columns={["속 조건", "결과지", "읽는 이름"]}
                  rows={[
                    ["카틀레야", "퍼플", "미니퍼플"],
                    [
                      "카틀레야",
                      "퍼플 (온시디움 줄)",
                      "퍼플 그대로 — 속이 다름",
                    ],
                    ["전체", "온시알로하", "알로하"],
                  ]}
                />
              }
            />
          }
        >
          <AliasRowsEditor
            label="품종 이름 바꾸기"
            withGenus
            rows={draft.varietyAliases}
            onChange={(varietyAliases) =>
              onChange({ ...draft, varietyAliases })
            }
          />
        </RuleRow>
        <RuleRow
          label="속 이름 바꾸기"
          phone="list"
          count={draft.genusAliases.length}
          alignTop
          help={
            <RuleHelp
              topic="속 이름 바꾸기"
              when="결과지에 적힌 속 이름을 품종관리의 속 이름으로 바꿔 읽습니다. 속이 맞아야 그 속으로 보낸 출하만 후보가 됩니다."
              example={
                <ExampleTable
                  columns={["결과지", "읽는 속"]}
                  rows={[["온시디움1", "온시디움"]]}
                />
              }
            />
          }
        >
          <AliasRowsEditor
            label="속 이름 바꾸기"
            rows={draft.genusAliases}
            onChange={(genusAliases) => onChange({ ...draft, genusAliases })}
          />
        </RuleRow>
        <RuleRow
          label="메모로 읽을 품종"
          phone="list"
          count={draft.printedNames.length}
          alignTop
          help={
            <RuleHelp
              topic="메모로 읽을 품종"
              when="메모에서 품종으로 읽을 이름 목록입니다. 메모에 이 목록의 이름이 있으면 품종으로 읽고, 품목 칸에 이 목록의 이름이 있어도 메모를 함께 봅니다."
              example={
                <ExampleTable
                  columns={["품목 칸", "메모", "읽는 품종"]}
                  rows={[
                    ["카틀레야", "CA15 (목록에 있음)", "CA15"],
                    ["카틀레야", "아무말 (목록에 없음)", "품종 모름"],
                    ["미니퍼플 (목록에 있음)", "CA15", "CA15 ← 메모 우선"],
                    ["해피송 (목록에 없음)", "CA15", "해피송 ← 품목 칸 그대로"],
                  ]}
                />
              }
            />
          }
        >
          <TagListEditor
            label="메모로 읽을 품종 추가"
            name="메모로 읽을 품종"
            entry="품종 이름"
            placeholder="품종명 입력"
            items={draft.printedNames}
            onChange={(printedNames) => onChange({ ...draft, printedNames })}
          />
        </RuleRow>
      </RuleStage>
      <RuleStage stages={["find", "rounds"]}>
        <RuleRow
          label="경매 기간"
          phone="line"
          phoneNote="출하 후 경매일 기준"
          help={
            <RuleHelp
              topic="경매 기간"
              when="출하 하나가 경매에 나올 수 있는 횟수입니다. 이 안의 경매 결과만 그 출하의 후보로 보고, 지나도 남은 수량은 '기간 만료'로 검토에 올립니다. 출하 후 30일도 넘지 않습니다."
              example={<RoundsExample rounds={draft.maxRounds} />}
            />
          }
        >
          <RoundsStepper
            value={draft.maxRounds}
            onChange={(maxRounds) => onChange({ ...draft, maxRounds })}
          />
        </RuleRow>
      </RuleStage>
    </>
  );
}

function RoundsExample({ rounds }: { rounds: number }) {
  return (
    <ExampleTable
      columns={["6/21 출하 이후 경매", "이 출하의 후보인가"]}
      rows={[
        ["1번째 경매일", outcome(true, "후보")],
        [`${rounds}번째 경매일`, outcome(true, "후보 (마지막)")],
        [
          `${rounds + 1}번째 경매일`,
          outcome(false, "아님 → 남은 수량은 기간 만료"),
        ],
      ]}
    />
  );
}

function RoundsStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        className="size-8 px-0 max-lg:size-11"
        aria-label="경매 기간 줄이기"
        disabled={value <= MIN_ROUNDS}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </Button>
      <output
        aria-label="경매 기간"
        className="w-16 text-center font-semibold max-lg:w-13 max-lg:text-base"
      >
        {value}번
      </output>
      <Button
        type="button"
        variant="outline"
        className="size-8 px-0 max-lg:size-11"
        aria-label="경매 기간 늘리기"
        disabled={value >= MAX_ROUNDS}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </Button>
      <span className="text-meta text-muted-foreground max-lg:hidden">
        출하 후 경매일 기준
      </span>
    </div>
  );
}

/** Fax and aT links of a house: saved through their own API with the rules. */
export type HouseLinksState =
  | { status: "unlinked" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      draft: HouseLinksDraft;
      onChange: (draft: HouseLinksDraft) => void;
    };

export type CommonRuleCounts = {
  varietyAliases: number;
  genusAliases: number;
  printedNames: number;
  maxRounds: number;
};

export function HouseRulesPanel({
  houseName,
  house,
  links,
  common,
  onChange,
  onOpenCommon,
}: {
  houseName: string;
  house: HouseDraft;
  links: HouseLinksState;
  common: CommonRuleCounts;
  onChange: (house: HouseDraft) => void;
  onOpenCommon: () => void;
}) {
  return (
    <>
      <RuleStage stages={["collect"]}>
        <RuleRow
          label="팩스 발신 번호"
          phone="list"
          count={
            links.status === "ready"
              ? links.draft.senderNumbers.length
              : undefined
          }
          alignTop
          help={
            <RuleHelp
              topic="팩스 발신 번호"
              when={`이 번호에서 온 팩스만 받아서 ${houseName} 결과로 저장합니다.`}
              example={
                <ExampleTable
                  columns={["보낸 번호", "처리"]}
                  rows={[
                    ["등록한 번호", `${houseName} 결과로 저장`],
                    ["등록 안 한 번호", "받지 않음"],
                  ]}
                />
              }
            />
          }
        >
          <SenderNumbersEditor links={links} />
        </RuleRow>
        <RuleRow
          label="결과지 양식"
          help={
            <RuleHelp
              topic="결과지 양식"
              when="결과지 모양이 음성형이나 양재형과 같아야 자동으로 출하와 연결합니다. 미지원이면 결과는 보관만 하고 사람이 직접 연결합니다. 각 양식 옆 i에서 그 결과지 모양을 볼 수 있습니다."
            />
          }
        >
          <div
            role="radiogroup"
            aria-label={`${houseName} 결과지 양식`}
            className="inline-flex h-8 overflow-hidden rounded-sm border border-input bg-white text-sm max-lg:h-11 max-lg:text-[0.9375rem]"
          >
            {(["", ...RESULT_FORMS] as const).map((form) => {
              const selected = house.form === form;
              const label = form === "" ? "미지원" : FORM_LABELS[form];
              return (
                <div
                  key={form || "none"}
                  className={cn(
                    "flex items-center gap-1.5 border-l border-input pr-2.5 first:border-l-0",
                    selected ? "bg-accent" : "hover:bg-panel",
                    form === "" && "pr-0",
                  )}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={cn(
                      "h-full px-3",
                      form !== "" && "pr-0",
                      selected
                        ? "font-semibold text-foreground"
                        : "text-foreground-subtle",
                    )}
                    onClick={() =>
                      onChange(
                        house.form === "" && form !== ""
                          ? emptyHouseDraft(form)
                          : { ...house, form },
                      )
                    }
                  >
                    {label}
                  </button>
                  {form === "" ? null : (
                    <RuleHelp
                      topic={`${label} 결과지`}
                      contentClassName="w-[42rem]"
                    >
                      <ResultFormLayout form={form} />
                    </RuleHelp>
                  )}
                </div>
              );
            })}
          </div>
        </RuleRow>
      </RuleStage>
      {house.form === "" ? (
        <UnsupportedHouseNote />
      ) : (
        <MatchingStages
          houseName={houseName}
          house={house}
          common={common}
          onChange={onChange}
          onOpenCommon={onOpenCommon}
        />
      )}
      <RuleStage stages={["rounds"]}>
        <RuleRow
          label="aT 경매일 확인"
          phone="line"
          help={
            <RuleHelp
              topic="aT 경매일 확인"
              when="aT에서 경매가 열린 날을 확인해, 결과지가 오지 않은 날도 경매 한 번으로 셉니다. 그날 결과가 없는 수량은 다음날 '안 팔림(추정)'으로 기록합니다."
              example={
                <ExampleTable
                  columns={["날짜", "결과지", "aT", "경매로 셈"]}
                  rows={[
                    ["6/22", "옴", "열림", "1번째"],
                    ["6/24", "안 옴", "열림", "2번째 → 남은 수량 안 팔림 추정"],
                    ["6/26", "안 옴", "안 열림", "세지 않음"],
                  ]}
                />
              }
            />
          }
        >
          <AtMarketSelect links={links} />
        </RuleRow>
        <CommonRuleSummary onOpen={onOpenCommon}>
          경매 기간 <b>{common.maxRounds}번</b> · 지나면 기간 만료로 검토
        </CommonRuleSummary>
      </RuleStage>
    </>
  );
}

function MatchingStages({
  houseName,
  house,
  common,
  onChange,
  onOpenCommon,
}: {
  houseName: string;
  house: HouseDraft;
  common: CommonRuleCounts;
  onChange: (house: HouseDraft) => void;
  onOpenCommon: () => void;
}) {
  const grades = house.relativeGrades;
  const low = grades[0] ?? "특";
  const high = grades[1] ?? "특상";
  return (
    <>
      <RuleStage stages={["read"]}>
        <RuleRow
          label="메모 빈칸은 윗줄 따르기"
          phone="line"
          help={
            <RuleHelp
              topic="메모 빈칸은 윗줄 따르기"
              when="메모가 빈 줄은 바로 윗줄 메모의 품종을 이어받습니다. 품목이 바뀌면 이어받지 않습니다."
              example={
                <ExampleTable
                  columns={["경매번호", "품목", "메모", "읽는 품종"]}
                  rows={[
                    ["241-60", "카틀레야", "CA15", "CA15"],
                    ["241-70", "카틀레야", EMPTY, "CA15 ← 윗줄"],
                    ["241-80", "온시디움", EMPTY, "이어받지 않음"],
                  ]}
                  note="끄면 241-70은 품종을 모르는 줄로 남습니다."
                />
              }
            />
          }
        >
          <ToggleButton
            label={house.inheritMemo ? "켬" : "끔"}
            ariaLabel="메모 빈칸은 윗줄 따르기"
            pressed={house.inheritMemo}
            onChange={(inheritMemo) => onChange({ ...house, inheritMemo })}
          />
        </RuleRow>
        <RuleRow
          label="메모에 적힌 품종 읽기"
          phone="line"
          help={
            <RuleHelp
              topic="메모에 적힌 품종 읽기"
              when="품목 칸에 '카틀레야'처럼 속 이름만 있을 때, 메모에 적힌 품종 이름을 읽습니다. 공통 규칙의 '메모로 읽을 품종'에 있는 이름만 읽습니다."
              example={
                <ExampleTable
                  columns={["품목", "메모", "켬", "끔"]}
                  rows={[["카틀레야", "해피송", "해피송", "품종 모름"]]}
                />
              }
            />
          }
        >
          <ToggleButton
            label={house.readMemoVariety ? "켬" : "끔"}
            ariaLabel="메모에 적힌 품종 읽기"
            pressed={house.readMemoVariety}
            onChange={(readMemoVariety) =>
              onChange({ ...house, readMemoVariety })
            }
          />
        </RuleRow>
        <RuleRow
          label="메모 줄임말"
          phone="list"
          count={house.memoAliases.length}
          alignTop
          help={
            <RuleHelp
              topic="메모 줄임말"
              when={`${houseName}이 메모에 줄여 적는 말을 품종으로 바꿔 읽습니다. 품종을 비우면 그 메모로는 품종을 정하지 않습니다.`}
              example={
                <ExampleTable
                  columns={["품목", "메모", "읽는 품종"]}
                  rows={[
                    ["온시디움", "레이디", "트리포라레이디"],
                    ["카틀레야", "레이디", "핑크레이디"],
                    ["카틀레야", "아리송,핑크", "핑크러브·미니퍼플·아리송 중"],
                  ]}
                />
              }
            />
          }
        >
          <MemoAliasesEditor house={house} onChange={onChange} />
        </RuleRow>
        <RuleRow
          label="규격 읽을 칸 순서"
          help={
            <RuleHelp
              topic="규격 읽을 칸 순서"
              when="송이 수 같은 규격을 어느 칸에서 읽을지 정합니다. 앞 칸에 숫자 규격이 없으면 다음 칸을 봅니다."
              example={
                <ExampleTable
                  columns={["등급 칸", "메모 칸", "읽는 규격"]}
                  rows={[
                    ["2송이", "3송이", "2송이 ← 등급 칸 먼저"],
                    ["특상", "3송이", "3송이 ← 등급 칸에 숫자 없음"],
                    [EMPTY, EMPTY, "모름 → 규격은 비교 안 함"],
                  ]}
                  note="순서가 등급 칸 → 메모 칸일 때의 예입니다."
                />
              }
            />
          }
        >
          <div className="flex flex-wrap items-center gap-1.5 text-sm max-lg:flex-col max-lg:items-stretch max-lg:gap-2">
            {house.gradeSlots.map((slot, index) => (
              <label
                key={index}
                className="flex items-center gap-1 max-lg:gap-2"
              >
                <span className="font-semibold max-lg:w-4">{index + 1}</span>
                <NativeSelect
                  drawn
                  aria-label={`${houseName} 규격 읽을 칸 ${index + 1}순위`}
                  className="h-8 w-32 max-lg:h-11 max-lg:w-auto max-lg:flex-1"
                  value={slot}
                  onChange={(event) =>
                    onChange({
                      ...house,
                      gradeSlots: house.gradeSlots.map((current, i) =>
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
          </div>
        </RuleRow>
        <CommonRuleSummary onOpen={onOpenCommon}>
          품종 이름 바꾸기 {common.varietyAliases} · 속 이름 바꾸기{" "}
          {common.genusAliases} · 메모로 읽을 품종 {common.printedNames}
        </CommonRuleSummary>
      </RuleStage>

      <RuleStage
        stages={["find"]}
        help={
          <RuleHelp topic="출하 찾기" wide>
            <FindStageExample maxRounds={common.maxRounds} />
          </RuleHelp>
        }
      >
        <div className="flex border-b border-border-subtle py-1.5 max-lg:px-3 max-lg:py-2.5">
          <span
            aria-hidden="true"
            className="text-sm leading-8 font-semibold max-lg:hidden lg:w-48 lg:shrink-0 xl:w-50"
          >
            후보 조건
          </span>
          <ol className="flex flex-wrap gap-x-4 text-sm leading-8 max-lg:gap-x-3 max-lg:leading-6">
            {FIND_CONDITIONS.map((condition, index) => (
              <li key={condition}>
                {index + 1}. {condition}
              </li>
            ))}
          </ol>
        </div>
        <RuleRow
          label="송이 수가 아닌 등급"
          phone="list"
          count={house.relativeGrades.length}
          help={
            <RuleHelp
              topic="송이 수가 아닌 등급"
              when="특·특상처럼 품질을 나타내는 등급입니다. 송이 수와 비교하지 않고, 같은 날 두 등급의 값을 비교할 때만 씁니다. 낮은 등급부터 적습니다."
              example={
                <ExampleTable
                  columns={["결과지 등급", "보낸 출하", "후보인가"]}
                  rows={[
                    [high, "2송이", outcome(true, "후보")],
                    [high, "3송이", outcome(true, "후보")],
                  ]}
                  note="등급 칸이 이 등급이면 메모 칸 등 다음 칸에서 규격을 읽습니다."
                />
              }
            />
          }
        >
          <TagListEditor
            label={`${houseName} 송이 수가 아닌 등급 추가`}
            name="송이 수가 아닌 등급"
            entry="등급"
            placeholder="등급 입력"
            items={house.relativeGrades}
            onChange={(relativeGrades) =>
              onChange({ ...house, relativeGrades })
            }
          />
        </RuleRow>
        <CommonRuleSummary onOpen={onOpenCommon}>
          경매 기간 = 출하 후 <b>{common.maxRounds}번째</b> 경매일까지 (30일
          이내)
        </CommonRuleSummary>
      </RuleStage>

      <RuleStage stages={["split"]}>
        <RuleRow
          label="이어진 경매번호 묶기"
          phone="line"
          help={
            <RuleHelp
              topic="이어진 경매번호 묶기"
              when="앞번호가 같고 이어진 줄을 한 출하에서 나온 묶음으로 보고, 같은 출하에 함께 넣습니다. 품목·규격·메모가 같아야 묶습니다."
              example={
                <ExampleTable
                  columns={["경매번호", "품목·규격", "켬", "끔"]}
                  rows={[
                    ["241-10", "미니퍼플 2송이", "묶음 A", "따로"],
                    ["241-20", "미니퍼플 2송이", "묶음 A", "따로"],
                    ["241-30", "미니퍼플 2송이", "묶음 A", "따로"],
                    ["242-10", "미니퍼플 2송이", "묶음 B", "따로"],
                  ]}
                />
              }
            />
          }
        >
          <ToggleButton
            label={house.groupByNumberPrefix ? "켬" : "끔"}
            ariaLabel="이어진 경매번호 묶기"
            pressed={house.groupByNumberPrefix}
            onChange={(groupByNumberPrefix) =>
              onChange({ ...house, groupByNumberPrefix })
            }
          />
        </RuleRow>
        <RuleRow
          label="등급 값으로 규격 가리기"
          help={
            <RuleHelp
              topic="등급 값으로 규격 가리기"
              when="송이 수가 아닌 등급의 두 묶음이 같은 두 출하를 두고 겹칠 때, 값이 낮은 쪽을 작은 규격 출하에 넣습니다."
              example={
                <ExampleTable
                  columns={["묶음", "등급", "단가", "넣는 곳"]}
                  rows={[
                    ["A", low, "낮음", "2송이 출하"],
                    ["B", high, "높음", "3송이 출하"],
                  ]}
                />
              }
            />
          }
        >
          <p className="text-sm max-lg:text-muted-foreground">
            {grades.length >= 2
              ? `위 '송이 수가 아닌 등급' 순서를 씁니다 (${grades.join(" → ")})`
              : "'송이 수가 아닌 등급'을 두 개 이상 적으면 씁니다"}
          </p>
        </RuleRow>
      </RuleStage>
    </>
  );
}

const FIND_CONDITIONS = [
  "같은 경매장",
  "경매 기간 안",
  "같은 품종",
  "규격이 어긋나지 않음",
];

function FindStageExample({ maxRounds }: { maxRounds: number }) {
  return (
    <div className="space-y-3">
      <p>
        결과지 한 줄이 우리가 보낸 어느 출하인지 후보를 고릅니다. 아래 네 조건을
        모두 통과한 출하만 후보가 됩니다.
      </p>
      <div>
        <p className="mb-1 text-xs font-bold text-primary-strong">
          예: 결과지 한 줄 — 6/22 음성 · 카틀레야 · 2송이 · 메모 퍼플
        </p>
        <ExampleTable
          columns={["우리가 보낸 출하", "1", "2", "3", "4", "결과"]}
          rows={[
            [
              "6/21 음성 미니퍼플 2~3송이",
              "○",
              "○",
              "○",
              "○",
              outcome(true, "후보"),
            ],
            [
              "6/20 양재 미니퍼플 2송이",
              "✕",
              "",
              "",
              "",
              outcome(false, "다른 경매장"),
            ],
            [
              "5/10 음성 미니퍼플 2송이",
              "○",
              "✕",
              "",
              "",
              outcome(false, `${maxRounds}번 지남`),
            ],
            [
              "6/21 음성 CA15 2송이",
              "○",
              "○",
              "✕",
              "",
              outcome(false, "품종 다름"),
            ],
            [
              "6/21 음성 미니퍼플 3송이",
              "○",
              "○",
              "○",
              "✕",
              outcome(false, "2송이 ≠ 3송이"),
            ],
          ]}
          note="1 같은 경매장 · 2 경매 기간 안 · 3 같은 품종(퍼플 → 미니퍼플로 읽음) · 4 규격이 어긋나지 않음"
        />
      </div>
      <div>
        <p className="mb-1 text-xs font-bold text-primary-strong">
          4. 규격이 어긋나지 않음 — 확실히 다를 때만 뺍니다
        </p>
        <ExampleTable
          columns={["결과지 규격", "보낸 규격", "결과"]}
          rows={[
            ["2송이", "2~3송이", outcome(true, "후보 (겹침)")],
            ["2송이", "3송이", outcome(false, "뺌 (다름)")],
            ["상", "상", outcome(true, "후보 (같음)")],
            ["상", "2송이", outcome(true, "후보 (비교할 수 없음)")],
            ["모름", "2송이", outcome(true, "후보 (비교할 수 없음)")],
          ]}
          note="송이·대는 숫자끼리, 상·중·하는 글자끼리 비교합니다. 비교할 수 없으면 후보로 두되 근거가 약해 4단계에서 뒤로 밀립니다."
        />
      </div>
      <p>
        후보가 하나면 바로 연결하고, 여럿이면 4단계에서 고르거나 사람이
        확인하도록 남깁니다.
      </p>
    </div>
  );
}

function MemoAliasesEditor({
  house,
  onChange,
}: {
  house: HouseDraft;
  onChange: (house: HouseDraft) => void;
}) {
  if (useMobileLayout() === true)
    return (
      <PhoneMemoRows
        rows={house.memoAliases}
        onChange={(memoAliases) => onChange({ ...house, memoAliases })}
      />
    );
  const columns =
    "grid grid-cols-[8rem_minmax(0,1fr)_minmax(0,1.6fr)_2.25rem] gap-1.5";
  function update(index: number, patch: Partial<MemoRow>) {
    onChange({
      ...house,
      memoAliases: house.memoAliases.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    });
  }
  return (
    <div className="max-w-[47.5rem]">
      <div
        aria-hidden="true"
        className={`${columns} pb-0.5 text-meta text-muted-foreground`}
      >
        <span>속 (선택)</span>
        <span>메모에 적힌 말</span>
        <span>읽을 품종 (쉼표로 여러 개)</span>
        <span />
      </div>
      <ul className="space-y-1">
        {house.memoAliases.map((row, index) => (
          <li key={index} className={`${columns} items-center`}>
            <Input
              className="h-8"
              aria-label={`메모 줄임말 ${index + 1}행 속`}
              placeholder="전체"
              value={row.genus}
              onChange={(event) => update(index, { genus: event.target.value })}
            />
            <Input
              className="h-8"
              aria-label={`메모 줄임말 ${index + 1}행 메모에 적힌 말`}
              value={row.source}
              onChange={(event) =>
                update(index, { source: event.target.value })
              }
            />
            <Input
              className="h-8"
              aria-label={`메모 줄임말 ${index + 1}행 읽을 품종`}
              placeholder="품종 없음"
              value={row.varieties}
              onChange={(event) =>
                update(index, { varieties: event.target.value })
              }
            />
            <DeleteRowButton
              label={`메모 줄임말 ${index + 1}행 삭제`}
              onClick={() =>
                onChange({
                  ...house,
                  memoAliases: house.memoAliases.filter((_, i) => i !== index),
                })
              }
            />
          </li>
        ))}
      </ul>
      {house.memoAliases.length === 0 ? (
        <p className="py-1 text-sm text-muted-foreground">
          등록된 메모 줄임말이 없습니다.
        </p>
      ) : null}
      <AddRowButton
        onClick={() =>
          onChange({
            ...house,
            memoAliases: [
              ...house.memoAliases,
              { genus: "", source: "", varieties: "" },
            ],
          })
        }
      />
    </div>
  );
}

function LinksStatus({
  links,
}: {
  links: Exclude<HouseLinksState, { status: "ready" }>;
}) {
  if (links.status === "error")
    return (
      <p role="alert" className="text-sm text-destructive max-lg:p-3">
        {links.message}
      </p>
    );
  return (
    <p role="status" className="text-sm text-muted-foreground max-lg:p-3">
      {links.status === "loading"
        ? "연결 정보를 불러오고 있습니다."
        : "경매장 거래처에 연결되지 않아 설정할 수 없습니다."}
    </p>
  );
}

function SenderNumbersEditor({ links }: { links: HouseLinksState }) {
  const phone = useMobileLayout() === true;
  if (links.status !== "ready") return <LinksStatus links={links} />;
  const { draft, onChange } = links;
  const numbers = draft.senderNumbers;
  if (phone)
    return (
      <PhoneValueList
        label="팩스 발신 번호"
        field="번호"
        inputMode="tel"
        items={numbers}
        max={MAX_SENDER_NUMBERS}
        empty="등록된 번호가 없어 팩스를 받지 않습니다."
        onChange={(senderNumbers) => onChange({ ...draft, senderNumbers })}
      />
    );
  return (
    <ul className="flex flex-wrap items-center gap-1.5">
      {numbers.map((number, index) => (
        <li key={index} className="flex items-center gap-1">
          <Input
            aria-label={`팩스 발신 번호 ${index + 1}`}
            inputMode="tel"
            className="h-8 w-40"
            value={number}
            onChange={(event) =>
              onChange({
                ...draft,
                senderNumbers: numbers.map((value, i) =>
                  i === index ? event.target.value : value,
                ),
              })
            }
          />
          <DeleteRowButton
            label={`팩스 발신 번호 ${index + 1} 삭제`}
            onClick={() =>
              onChange({
                ...draft,
                senderNumbers: numbers.filter((_, i) => i !== index),
              })
            }
          />
        </li>
      ))}
      {numbers.length === 0 ? (
        <li className="text-sm text-muted-foreground">
          등록된 번호가 없어 팩스를 받지 않습니다.
        </li>
      ) : null}
      <li>
        <Button
          type="button"
          variant="outline"
          className="h-8"
          disabled={numbers.length >= MAX_SENDER_NUMBERS}
          onClick={() =>
            onChange({ ...draft, senderNumbers: [...numbers, ""] })
          }
        >
          번호 추가
        </Button>
      </li>
    </ul>
  );
}

function AtMarketSelect({ links }: { links: HouseLinksState }) {
  if (links.status !== "ready") return <LinksStatus links={links} />;
  const { draft, onChange } = links;
  return (
    <NativeSelect
      drawn
      aria-label="aT 경매일 확인 시장"
      className="h-8 w-36 max-lg:h-11"
      value={draft.atMarket}
      onChange={(event) =>
        onChange({ ...draft, atMarket: event.target.value as AtMarket | "" })
      }
    >
      <option value="">확인 안 함</option>
      {AT_MARKETS.map((market) => (
        <option key={market} value={market}>
          {AT_MARKET_LABELS[market]} 시장
        </option>
      ))}
    </NativeSelect>
  );
}

export function UnsupportedHouseNote() {
  return (
    <div
      role="note"
      className="border-t border-border-strong px-(--pane-x) py-3 text-sm"
    >
      <p className="font-semibold">
        결과지 양식이 미지원이라 2~4단계(결과지 읽기·출하 찾기·하나로 정하기)를
        하지 않습니다.
      </p>
      <p className="mt-0.5 text-meta text-muted-foreground">
        받은 결과는 사람이 직접 출하와 연결합니다. 양식이 지원되면 양식을 골라
        나머지 단계를 설정할 수 있습니다.
      </p>
    </div>
  );
}

const HIDDEN = <span className="text-muted-foreground">…</span>;
const READ = "bg-accent font-semibold text-primary-strong";

/** A cell of a sample result sheet; `read` marks what matching reads from it. */
function SheetCell({
  read,
  head,
  className,
  ...props
}: ComponentProps<"td"> & { read?: boolean; head?: boolean }) {
  return (
    <td
      className={cn(
        "border border-border-strong px-1 py-px whitespace-nowrap",
        head && "text-center font-semibold",
        read && READ,
        className,
      )}
      {...props}
    />
  );
}

function SampleSheet({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">
        초록 부분을 읽습니다. 이름·번호·금액은 …로 가렸습니다.
      </p>
      <div className="space-y-1.5 overflow-x-auto rounded border border-input bg-white p-2 text-[10px] leading-tight text-foreground">
        {children}
      </div>
    </div>
  );
}

const sheetTable = "w-full border-collapse";

function EumseongSheet() {
  const rows: ReactNode[][] = [
    [
      "1",
      "241-10",
      "카틀레야",
      "1.0",
      "특상",
      "없음",
      "15",
      HIDDEN,
      HIDDEN,
      "0",
      HIDDEN,
      "레이디",
    ],
    [
      "2",
      "241-20",
      "카틀레야",
      "1.0",
      "특상",
      "없음",
      "15",
      HIDDEN,
      HIDDEN,
      "0",
      HIDDEN,
      "",
    ],
    [
      "3",
      "241-30",
      "온시디움1",
      "1.0",
      "1대",
      "없음",
      "15",
      "0",
      "0",
      "0",
      HIDDEN,
      "",
    ],
  ];
  const read = [
    false,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    true,
    false,
    false,
    true,
  ];
  return (
    <SampleSheet>
      <p>
        <span className="font-bold">NH 농협</span>
        <span className="ml-2 font-semibold underline">○○○ 님께</span>
        <span className="ml-2">
          Fax : … · 자료 제공일 : 2026-10-27 · 자료 제공처 : 전자팩스시스템
        </span>
      </p>
      <table className={sheetTable}>
        <tbody>
          <tr>
            <SheetCell read>◇ 경매일자 : 2026/10/26</SheetCell>
            <SheetCell read>◇ 공판장 : 한국화훼농협 음성화훼유통센터</SheetCell>
          </tr>
          <tr>
            <SheetCell>◇ 출하처명 : 한국화훼농협</SheetCell>
            <SheetCell>◇ 주소 : …</SheetCell>
          </tr>
          <tr>
            <SheetCell>◇ 출하주성명 : ○○○</SheetCell>
            <SheetCell>◇ 전화번호 : …</SheetCell>
          </tr>
          <tr>
            <SheetCell>◇ 전송자명 : ○○○</SheetCell>
            <SheetCell>◇ 팩스번호 : …</SheetCell>
          </tr>
          <tr>
            <SheetCell colSpan={2} className="text-[11px]">
              ★ 귀하의 수탁판매품에 대하여 아래와 같이 정산합니다.
            </SheetCell>
          </tr>
        </tbody>
      </table>
      <table className={sheetTable}>
        <tbody>
          <tr>
            {[
              "순번",
              "경매번호",
              "품명",
              "중량",
              "등급",
              "과수",
              "수량",
              "경락단가",
              "경락금액",
              "보전액",
              "중매인",
              "메모",
            ].map((label, index) => (
              <SheetCell key={label} head read={read[index]}>
                {label}
              </SheetCell>
            ))}
          </tr>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) => (
                <SheetCell
                  key={index}
                  read={read[index]}
                  className="text-center"
                >
                  {cell}
                </SheetCell>
              ))}
            </tr>
          ))}
          <tr>
            <SheetCell head>합계</SheetCell>
            <SheetCell colSpan={5} />
            <SheetCell className="text-center">45</SheetCell>
            <SheetCell />
            <SheetCell className="text-center">{HIDDEN}</SheetCell>
            <SheetCell className="text-center">0</SheetCell>
            <SheetCell colSpan={2} />
          </tr>
        </tbody>
      </table>
      <table className={sheetTable}>
        <tbody>
          <tr>
            <SheetCell head read rowSpan={2}>
              총경락금액
            </SheetCell>
            <SheetCell head colSpan={6}>
              공제하는 금액내역
            </SheetCell>
            <SheetCell head read rowSpan={2}>
              가격보전금액
            </SheetCell>
            <SheetCell head read rowSpan={2}>
              받으실금액
            </SheetCell>
          </tr>
          <tr>
            {["상장수수료", "운송비", "하역선별비", "쓰레기유발금", "기타"].map(
              (label) => (
                <SheetCell key={label} head>
                  {label}
                </SheetCell>
              ),
            )}
            <SheetCell head read>
              공제금합계
            </SheetCell>
          </tr>
          <tr>
            {[true, false, false, false, false, false, true, true, true].map(
              (isRead, index) => (
                <SheetCell key={index} read={isRead} className="text-center">
                  {HIDDEN}
                </SheetCell>
              ),
            )}
          </tr>
          <tr>
            <SheetCell colSpan={9}>
              매매방법[경매] 은행[…] 계좌[…] 예금주[○○○]
            </SheetCell>
          </tr>
          <tr>
            <SheetCell colSpan={9}>
              위 자료는 속박이, 선별불량 등으로 정산대금이 변경될 수 있습니다.
            </SheetCell>
          </tr>
        </tbody>
      </table>
    </SampleSheet>
  );
}

function YangjaeSheet() {
  const rows: ReactNode[][] = [
    [
      "26/06/08",
      "26/06/08",
      "A0221-01",
      "석곡",
      "단정학",
      "특",
      "2",
      "40",
      HIDDEN,
      HIDDEN,
      "0",
    ],
    [
      "26/06/08",
      "26/06/08",
      "A0223-01",
      "카틀레야",
      "CA15",
      "특",
      "2",
      "30",
      "0",
      "0",
      "0",
    ],
    [
      "26/06/08",
      "26/06/08",
      "A0227-01",
      "카틀레야",
      "퍼플/02",
      "특",
      "3",
      "45",
      HIDDEN,
      HIDDEN,
      "0",
    ],
    [
      "26/06/08",
      "26/06/08",
      "A0230-01",
      "카틀레야",
      "퍼플/03",
      "특",
      "3",
      "45",
      HIDDEN,
      HIDDEN,
      "0",
    ],
  ];
  const read = [
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
  ];
  return (
    <SampleSheet>
      <p className="text-center text-[14px] font-bold underline">
        출하자 정산내역 (난)
      </p>
      <div className="space-y-0.5">
        <p className="flex justify-between">
          <span>출하자명 : ○○○(…)</span>
          <span>출력일시 : 2026/06/08 17:49:58</span>
        </p>
        <p className="flex justify-between">
          <span className={cn("px-0.5", READ)}>경매일자 : 2026/06/08</span>
          <span>페이지 : 1 / 1</span>
        </p>
      </div>
      <table className={sheetTable}>
        <tbody>
          <tr>
            {[
              "출하일자",
              "경매일자",
              "상장번호",
              "품목명",
              "품종명",
              "등급",
              "상자",
              "분수량",
              "단가",
              "금액",
              "부가세",
            ].map((label, index) => (
              <SheetCell key={label} head read={read[index]}>
                {label}
              </SheetCell>
            ))}
          </tr>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) => (
                <SheetCell
                  key={index}
                  read={read[index]}
                  className={cn(
                    "border-transparent",
                    index >= 6 && "text-right",
                  )}
                >
                  {cell}
                </SheetCell>
              ))}
            </tr>
          ))}
          <tr>
            <SheetCell colSpan={6} className="border-transparent" />
            <SheetCell className="text-right">10</SheetCell>
            <SheetCell className="text-right">160분</SheetCell>
            <SheetCell head>합계</SheetCell>
            <SheetCell read colSpan={2} className="text-right">
              {HIDDEN}
            </SheetCell>
          </tr>
        </tbody>
      </table>
      <table className={sheetTable}>
        <tbody>
          <tr>
            {[
              "상장수수료",
              "하역비",
              "",
              "운송비",
              "미수금",
              "선도금상환액",
              "고랭지시설",
              "습식용기렌탈비",
              "자조금",
              "회비",
            ].map((label, index) => (
              <SheetCell key={index} head>
                {label}
              </SheetCell>
            ))}
          </tr>
          <tr>
            {Array.from({ length: 10 }, (_, index) => (
              <SheetCell key={index} className="text-right">
                0
              </SheetCell>
            ))}
          </tr>
          <tr>
            <SheetCell colSpan={10} className="text-right">
              <span className={cn("px-0.5", READ)}>공제액합계 …</span>{" "}
              <span className={cn("px-0.5", READ)}>차인지급액 …</span>
            </SheetCell>
          </tr>
        </tbody>
      </table>
    </SampleSheet>
  );
}

function ResultFormLayout({ form }: { form: ResultForm }) {
  return form === "EUMSEONG" ? <EumseongSheet /> : <YangjaeSheet />;
}
