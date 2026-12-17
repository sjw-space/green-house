"use client";

import { Minus, Plus } from "lucide-react";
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
import {
  CommonRuleSummary,
  RuleHelp,
  RuleRow,
  RuleStage,
  type RuleStageId,
} from "./RuleStages";

const MIN_ROUNDS = 1;
const MAX_ROUNDS = 30;
const MAX_SENDER_NUMBERS = 10;
const GRADE_LABELS: Record<GradeField, string> = {
  VARIETY_SUFFIX: "품종 코드",
  GRADE: "등급",
  MEMO: "메모",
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
          label="품종 별칭"
          alignTop
          help={
            <RuleHelp
              topic="품종 별칭"
              when="결과지의 품목·품종 칸과 메모를 출하 품목의 품종 이름으로 맞출 때. 모든 경매장에 적용하며, 속을 적으면 그 속의 행에만 씁니다."
              example="속 카틀레야 · 퍼플 → 미니퍼플: 카틀레야 행의 퍼플만 미니퍼플로 읽고, 온시디움 행의 퍼플은 그대로 둡니다."
            />
          }
        >
          <AliasRowsEditor
            label="품종 별칭"
            withGenus
            rows={draft.varietyAliases}
            onChange={(varietyAliases) =>
              onChange({ ...draft, varietyAliases })
            }
          />
        </RuleRow>
        <RuleRow
          label="속 별칭"
          alignTop
          help={
            <RuleHelp
              topic="속 별칭"
              when="결과지의 속 표기를 품종관리의 속으로 맞출 때. 속이 맞아야 그 속의 출하 품목만 후보가 됩니다."
              example="온시디움1 → 온시디움"
            />
          }
        >
          <AliasRowsEditor
            label="속 별칭"
            rows={draft.genusAliases}
            onChange={(genusAliases) => onChange({ ...draft, genusAliases })}
          />
        </RuleRow>
        <RuleRow
          label="메모 확인 품종"
          alignTop
          help={
            <RuleHelp
              topic="메모 확인 품종"
              when="품목 칸에 이 품종이 찍혀 있어도 메모를 함께 읽어 품종을 다시 정할 때."
              example="품목 미니퍼플 + 메모 CA15 → CA15로 비교"
            />
          }
        >
          <TagListEditor
            label="메모 확인 품종 추가"
            placeholder="품종명 입력"
            items={draft.printedNames}
            onChange={(printedNames) => onChange({ ...draft, printedNames })}
          />
        </RuleRow>
      </RuleStage>
      <RuleStage stages={["find", "rounds"]}>
        <RuleRow
          label="경매 회차 상한"
          help={
            <RuleHelp
              topic="경매 회차 상한"
              when="출하 품목이 경매에 나올 수 있는 기간을 정할 때. 출하분 찾기, 유찰 추정, 기간 만료 판정에 같은 값을 씁니다."
              example="6회: 6/21 출하분은 이후 6번째 경매일(30일 이내)까지만 후보가 되고, 그 뒤 남은 수량은 기간 만료로 검토에 올라갑니다."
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
        className="h-8 w-8 px-0"
        aria-label="회차 줄이기"
        disabled={value <= MIN_ROUNDS}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </Button>
      <output
        aria-label="경매 회차 상한"
        className="w-12 text-center font-semibold"
      >
        {value}회
      </output>
      <Button
        type="button"
        variant="outline"
        className="h-8 w-8 px-0"
        aria-label="회차 늘리기"
        disabled={value >= MAX_ROUNDS}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </Button>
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
          alignTop
          help={
            <RuleHelp
              topic="팩스 발신 번호"
              when="팩스 수신함에서 결과지를 내려받을 때와, 받은 결과를 경매장에 붙일 때."
              example={`등록한 번호에서 온 팩스만 수집해 ${houseName} 결과로 연결합니다. 번호가 없으면 이 경매장 팩스는 받지 않습니다.`}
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
              when="수집한 결과를 자동 매칭할지 정할 때."
              example="음성형·양재형: 읽기부터 수량 나누기까지 거쳐 자동 연결합니다. 미지원: 결과만 보관하고 사람이 대사합니다."
            />
          }
        >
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
          label="aT 시장"
          help={
            <RuleHelp
              topic="aT 시장"
              when="경매 회차를 셀 때. 결과지가 없는 날도 aT에서 경매가 열렸으면 한 회차로 셉니다."
              example="6/24 결과지 없음 + aT 개최 확인 → 6/24도 회차. 결과를 알 수 없는 잔량은 다음날 유찰로 추정합니다."
            />
          }
        >
          <AtMarketSelect links={links} />
        </RuleRow>
        <CommonRuleSummary onOpen={onOpenCommon}>
          회차 상한 <b>{common.maxRounds}회</b> · 지나면 기간 만료로 검토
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
  return (
    <>
      <RuleStage stages={["read"]}>
        <RuleRow
          label="빈 메모 승계"
          help={
            <RuleHelp
              topic="빈 메모 승계"
              when="메모 칸이 빈 행의 품종을 정할 때. 품목이 바뀌면 끊깁니다."
              example="241-60 메모 CA15, 241-70 메모 빈칸 → 241-70도 CA15로 읽습니다."
            />
          }
        >
          <ToggleButton
            label={house.inheritMemo ? "켬" : "끔"}
            ariaLabel="빈 메모 승계"
            pressed={house.inheritMemo}
            onChange={(inheritMemo) => onChange({ ...house, inheritMemo })}
          />
        </RuleRow>
        <RuleRow
          label="메모에서 품종 찾기"
          help={
            <RuleHelp
              topic="메모에서 품종 찾기"
              when="품목 칸이 '카틀레야'처럼 속 이름뿐일 때 메모로 품종을 좁힐 때."
              example="품목 카틀레야 + 메모 해피송 → 품종 해피송으로 비교합니다."
            />
          }
        >
          <ToggleButton
            label={house.readMemoVariety ? "켬" : "끔"}
            ariaLabel="메모에서 품종 찾기"
            pressed={house.readMemoVariety}
            onChange={(readMemoVariety) =>
              onChange({ ...house, readMemoVariety })
            }
          />
        </RuleRow>
        <RuleRow
          label="메모 별칭"
          alignTop
          help={
            <RuleHelp
              topic="메모 별칭"
              when="이 경매장이 메모에 적는 약칭을 품종으로 바꿀 때. 품종을 비우면 그 메모로는 품종을 정하지 않습니다."
              example="온시디움 행 메모 '레이디' → 트리포라레이디, 카틀레야 행이면 핑크레이디."
            />
          }
        >
          <MemoAliasesEditor house={house} onChange={onChange} />
        </RuleRow>
        <RuleRow
          label="규격 열 읽는 순서"
          help={
            <RuleHelp
              topic="규격 열 읽는 순서"
              when="결과 행의 규격(송이 수)을 정할 때. 앞 순위 칸에 숫자 규격이 없으면 다음 칸을 봅니다."
              example="등급 칸 '특상', 메모 '3송이' → 규격 3송이."
            />
          }
        >
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            {house.gradeSlots.map((slot, index) => (
              <label key={index} className="flex items-center gap-1">
                <span className="font-semibold">{index + 1}</span>
                <NativeSelect
                  aria-label={`${houseName} 규격 열 ${index + 1}순위`}
                  className="h-8 w-28 bg-white"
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
          품종 별칭 {common.varietyAliases} · 속 별칭 {common.genusAliases} ·
          메모 확인 품종 {common.printedNames}
        </CommonRuleSummary>
      </RuleStage>

      <RuleStage
        stages={["find"]}
        help={
          <RuleHelp topic="출하분 찾기" wide>
            <FindStageExample />
          </RuleHelp>
        }
      >
        <ul className="mb-1 flex flex-wrap gap-1.5 text-xs text-[#3d4a40]">
          {["같은 경매장", "경매 기간 안", "속·품종 같음", "규격 겹침"].map(
            (condition) => (
              <li
                key={condition}
                className="rounded-md border border-border-subtle px-2 py-1"
              >
                {condition}
              </li>
            ),
          )}
        </ul>
        <RuleRow
          label="상대 등급"
          help={
            <RuleHelp
              topic="상대 등급"
              when="'규격 겹침'을 볼 때 이 등급은 송이 수가 아니므로 비교에서 뺍니다. 수량 나누기의 단가 비교에도 이 순서(낮은 것부터)를 씁니다."
              example="결과 등급 '특상' → 2송이·3송이 출하분이 모두 후보가 됩니다."
            />
          }
        >
          <TagListEditor
            label={`${houseName} 상대 등급 추가`}
            placeholder="등급 입력"
            items={house.relativeGrades}
            onChange={(relativeGrades) =>
              onChange({ ...house, relativeGrades })
            }
          />
        </RuleRow>
        <CommonRuleSummary onOpen={onOpenCommon}>
          경매 기간 = 출하 후 첫 <b>{common.maxRounds}회</b> 경매일, 30일 이내
        </CommonRuleSummary>
      </RuleStage>

      <RuleStage stages={["split"]}>
        <RuleRow
          label="경매번호 앞번호로 묶기"
          help={
            <RuleHelp
              topic="경매번호 앞번호로 묶기"
              when="연속된 결과 행을 한 출하분에서 나온 묶음으로 보고 함께 배분할 때."
              example="241-10, 241-20, 241-30이 이어지고 품목·규격·메모가 같으면 한 묶음으로 같은 출하 품목에 넣습니다."
            />
          }
        >
          <ToggleButton
            label={house.groupByNumberPrefix ? "켬" : "끔"}
            ariaLabel="경매번호 앞번호로 묶기"
            pressed={house.groupByNumberPrefix}
            onChange={(groupByNumberPrefix) =>
              onChange({ ...house, groupByNumberPrefix })
            }
          />
        </RuleRow>
        <RuleRow
          label="상대 등급 단가 비교"
          help={
            <RuleHelp
              topic="상대 등급 단가 비교"
              when="상대 등급이 다른 두 묶음이 같은 두 출하 품목을 두고 겨룰 때."
              example="특 묶음 단가 < 특상 묶음 단가 → 특은 2송이, 특상은 3송이 출하분으로 넣습니다."
            />
          }
        >
          <p className="text-sm text-[#3d4a40]">
            {house.relativeGrades.length >= 2
              ? `출하분 찾기의 상대 등급 순서를 씁니다 (${house.relativeGrades.join(" → ")})`
              : "상대 등급을 두 개 이상 적으면 씁니다"}
          </p>
        </RuleRow>
      </RuleStage>
    </>
  );
}

function FindStageExample() {
  const rows: [string, boolean, string][] = [
    ["6/21 음성 미니퍼플 2송이", true, "모두 맞음"],
    [
      "6/21 음성 미니퍼플 3송이~",
      true,
      "특상은 상대 등급이라 송이 수를 비교하지 않음",
    ],
    ["6/20 양재 미니퍼플 2송이", false, "다른 경매장"],
    ["5/10 음성 미니퍼플 2송이", false, "출하 후 경매 회차 상한이 지남"],
    ["6/21 음성 CA15 2송이", false, "품종 다름 (퍼플 → 미니퍼플)"],
  ];
  return (
    <div className="space-y-2">
      <p>
        결과 한 행이 어느 출하 품목에서 왔는지 후보를 고릅니다. 네 조건을 모두
        맞는 출하 품목만 후보가 됩니다.
      </p>
      <p className="text-xs font-bold text-[#246b38]">
        예: 6/22 음성 · 카틀레야 · 특상 · 메모 퍼플 · 30분
      </p>
      <table className="w-full text-xs">
        <thead className="text-left text-muted-foreground">
          <tr>
            <th className="py-1 pr-2 font-semibold">출하 품목</th>
            <th className="py-1 pr-2 font-semibold">판정</th>
            <th className="py-1 font-semibold">이유</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([lot, candidate, reason]) => (
            <tr key={lot} className="border-t border-[#eef1ec]">
              <td className="py-1 pr-2">{lot}</td>
              <td
                className={
                  candidate
                    ? "py-1 pr-2 font-bold text-[#246b38]"
                    : "py-1 pr-2 font-bold text-[#9b341e]"
                }
              >
                {candidate ? "후보" : "제외"}
              </td>
              <td className="py-1">{reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        후보가 하나면 바로 확정하고, 여럿이면 수량 나누기 규칙으로 고르거나
        검토로 남깁니다.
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
    <div>
      <div
        aria-hidden="true"
        className={`${columns} px-1 pb-0.5 text-xs font-semibold text-muted-foreground`}
      >
        <span>속 (선택)</span>
        <span>메모 원문</span>
        <span>품종 (쉼표로 여러 개)</span>
        <span />
      </div>
      <ul className="space-y-1">
        {house.memoAliases.map((row, index) => (
          <li key={index} className={`${columns} items-center`}>
            <Input
              className="h-9"
              aria-label={`메모 별칭 ${index + 1}행 속`}
              placeholder="전체"
              value={row.genus}
              onChange={(event) => update(index, { genus: event.target.value })}
            />
            <Input
              className="h-9"
              aria-label={`메모 별칭 ${index + 1}행 메모 원문`}
              value={row.source}
              onChange={(event) =>
                update(index, { source: event.target.value })
              }
            />
            <Input
              className="h-9"
              aria-label={`메모 별칭 ${index + 1}행 품종`}
              placeholder="품종 없음"
              value={row.varieties}
              onChange={(event) =>
                update(index, { varieties: event.target.value })
              }
            />
            <DeleteRowButton
              label={`메모 별칭 ${index + 1}행 삭제`}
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
          등록된 메모 별칭이 없습니다.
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
      <p role="alert" className="text-sm text-[#9b341e]">
        {links.message}
      </p>
    );
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {links.status === "loading"
        ? "연결 정보를 불러오고 있습니다."
        : "경매장 거래처에 연결되지 않아 설정할 수 없습니다."}
    </p>
  );
}

function SenderNumbersEditor({ links }: { links: HouseLinksState }) {
  if (links.status !== "ready") return <LinksStatus links={links} />;
  const { draft, onChange } = links;
  const numbers = draft.senderNumbers;
  return (
    <ul className="flex flex-wrap items-center gap-1.5">
      {numbers.map((number, index) => (
        <li key={index} className="flex items-center gap-1">
          <Input
            aria-label={`팩스 발신 번호 ${index + 1}`}
            inputMode="tel"
            className="h-9 w-40"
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
          등록된 번호가 없어 수집되지 않습니다.
        </li>
      ) : null}
      <li>
        <Button
          type="button"
          variant="outline"
          className="h-9"
          disabled={numbers.length >= MAX_SENDER_NUMBERS}
          onClick={() =>
            onChange({ ...draft, senderNumbers: [...numbers, ""] })
          }
        >
          <Plus aria-hidden="true" />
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
      aria-label="aT 시장"
      className="h-9 w-36 bg-white"
      value={draft.atMarket}
      onChange={(event) =>
        onChange({ ...draft, atMarket: event.target.value as AtMarket | "" })
      }
    >
      <option value="">연결 안 함</option>
      {AT_MARKETS.map((market) => (
        <option key={market} value={market}>
          {AT_MARKET_LABELS[market]}
        </option>
      ))}
    </NativeSelect>
  );
}

export function UnsupportedHouseNote() {
  return (
    <div
      role="note"
      className="my-1 rounded-md border border-dashed border-border-subtle bg-background px-3 py-2 text-sm"
    >
      <p className="font-semibold">
        결과지 양식이 미지원이라 읽기·출하분 찾기·수량 나누기를 하지 않습니다.
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        수집 결과는 사람이 대사합니다. 양식이 지원되면 양식을 골라 나머지 단계를
        설정할 수 있습니다.
      </p>
    </div>
  );
}
