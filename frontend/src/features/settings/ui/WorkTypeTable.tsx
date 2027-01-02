"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { WorkType, WorkTypeTemplate } from "@/entities/farm/types";
import { getWorkTypeTemplateLabel } from "@/entities/farm/workTypes";
import { cn } from "@/shared/lib/cn";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { SettingTitle } from "@/shared/ui/SettingRows";
import { groupWorkTypes } from "../lib/workTypeGroups";
import type { WorkTypeSettings } from "../model/useWorkTypeSettings";
import { TemplateSelect } from "./TemplateSelect";

const COLUMN_COUNT = 5;
const headClass =
  "sticky top-0 z-1 h-7.5 border-b border-border-subtle bg-white px-2 text-meta font-normal whitespace-nowrap text-muted-foreground";
const cellClass = "border-b border-border-subtle px-2";
/** Rows with controls in them are taller than the ones only read. */
const editCell = `${cellClass} h-11`;
const readCell = `${cellClass} h-9`;

/** Every work type in one table, by group; those of the first group are changed in place. */
export function WorkTypeTable({ settings }: { settings: WorkTypeSettings }) {
  const { errorMessage, loading, workTypes } = settings;
  const groups = groupWorkTypes(workTypes);
  const activeCount = workTypes.filter((workType) => workType.active).length;

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <SettingTitle
        title="작업 유형"
        description="작업 등록 화면과 같은 구분으로 보여 줍니다. 바꾸면 바로 저장되고 작업 등록 화면에 반영됩니다."
        aside={loading ? null : `${activeCount}개 사용 중`}
      />
      {errorMessage ? (
        <InlineError className="mx-5 mb-3">{errorMessage}</InlineError>
      ) : null}
      <div className="table-scroll min-h-0 flex-1 overflow-y-auto border-t border-border-strong px-5 pb-4">
        {loading ? (
          <p className="py-4 text-sm text-muted-foreground">
            불러오는 중입니다.
          </p>
        ) : (
          <table className="w-full max-w-[62.5rem] table-fixed border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr>
                <th
                  scope="col"
                  className={cn(headClass, "w-10 pl-0 text-right")}
                >
                  No.
                </th>
                <th scope="col" className={cn(headClass, "w-[36%]")}>
                  이름
                </th>
                <th scope="col" className={headClass}>
                  입력 양식
                </th>
                <th scope="col" className={cn(headClass, "w-24")}>
                  사용
                </th>
                <th scope="col" className={cn(headClass, "w-22")}>
                  순서
                </th>
              </tr>
            </thead>
            <GeneralRows settings={settings} workTypes={groups.GENERAL} />
            <FixedRows
              title="구조 변경 작업"
              description="난 묶음의 수량·위치를 바꾸는 작업이라 이름·양식·사용 여부를 바꿀 수 없습니다."
              workTypes={groups.STRUCTURE_CHANGE}
            />
            <FixedRows
              title="직접 등록하지 않는 유형"
              description="작업 등록 화면에 나오지 않습니다. 다른 화면의 처리 결과로 기록됩니다."
              workTypes={groups.NOT_REGISTERED}
            />
          </table>
        )}
      </div>
    </section>
  );
}

function GroupRow({
  count,
  description,
  title,
}: {
  count: number;
  description: string;
  title: string;
}) {
  return (
    <tr>
      <th
        colSpan={COLUMN_COUNT}
        scope="colgroup"
        className="h-11 border-b border-border-strong px-0 pt-2.5 font-normal"
      >
        <span className="font-semibold">{title}</span> {count}개
        <span className="ml-2 text-meta text-muted-foreground">
          {description}
        </span>
      </th>
    </tr>
  );
}

function RowNumber({ children }: { children: ReactNode }) {
  return (
    <span className="block text-right text-muted-foreground tabular-nums">
      {children}
    </span>
  );
}

function GeneralRows({
  settings: {
    createWorkType,
    customTypeTemplates: templates,
    move,
    saving,
    updateWorkType,
  },
  workTypes,
}: {
  settings: WorkTypeSettings;
  workTypes: WorkType[];
}) {
  const [nameDrafts, setNameDrafts] = useState<Record<number, string>>({});

  function commitName(workType: WorkType) {
    const draft = nameDrafts[workType.id];
    setNameDrafts(({ [workType.id]: _dropped, ...rest }) => rest);
    const name = draft?.trim();
    if (!name || name === workType.name) return;
    updateWorkType(workType, { name });
  }

  return (
    <tbody>
      <GroupRow
        title="일반 작업"
        count={workTypes.length}
        description="이름·입력 양식·사용 여부·순서를 바꿀 수 있습니다. 순서는 이 구분 안에서만 바뀝니다."
      />
      {workTypes.map((workType, index) => {
        const editable = workType.settingsEditable;
        const openPlans = workType.active ? 0 : workType.openOperationCount;
        const line = openPlans > 0 ? "border-b-0" : "";
        const row = (
          <tr key={workType.id}>
            <td className={cn(editCell, line, "pl-0")}>
              <RowNumber>{index + 1}</RowNumber>
            </td>
            <td className={cn(editCell, line)}>
              <Input
                aria-label={`${workType.name} 이름`}
                className="h-8"
                disabled={saving || !editable}
                value={nameDrafts[workType.id] ?? workType.name}
                onChange={(event) =>
                  setNameDrafts((current) => ({
                    ...current,
                    [workType.id]: event.target.value,
                  }))
                }
                onBlur={() => (editable ? commitName(workType) : undefined)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing)
                    event.currentTarget.blur();
                }}
              />
            </td>
            <td className={cn(editCell, line)}>
              {editable && workType.templateEditable ? (
                <TemplateSelect
                  className="h-8"
                  disabled={saving}
                  label={`${workType.name} 입력 양식`}
                  templates={templates}
                  value={workType.template}
                  onChange={(template) =>
                    updateWorkType(workType, { template })
                  }
                />
              ) : (
                <>
                  {getWorkTypeTemplateLabel(workType.template)}
                  <span className="ml-2 text-meta whitespace-nowrap text-muted-foreground">
                    기록 있음 · 고정
                  </span>
                </>
              )}
            </td>
            <td className={cn(editCell, line)}>
              <label className="inline-flex h-8 items-center gap-2 whitespace-nowrap">
                <input
                  aria-label={`${workType.name} 사용`}
                  checked={workType.active}
                  className="h-4 w-4 accent-primary"
                  disabled={saving || !editable}
                  type="checkbox"
                  onChange={(event) =>
                    updateWorkType(workType, { active: event.target.checked })
                  }
                />
                <span aria-hidden="true">
                  {workType.active ? "사용" : "미사용"}
                </span>
              </label>
            </td>
            <td className={cn(editCell, line)}>
              <div className="flex">
                <Button
                  aria-label={`${workType.name} 위로 이동`}
                  className="rounded-r-none"
                  disabled={saving || !editable || index === 0}
                  size="icon-sm"
                  title="위로"
                  variant="outline"
                  onClick={() => move(workType, -1)}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  aria-label={`${workType.name} 아래로 이동`}
                  className="-ml-px rounded-l-none"
                  disabled={
                    saving || !editable || index === workTypes.length - 1
                  }
                  size="icon-sm"
                  title="아래로"
                  variant="outline"
                  onClick={() => move(workType, 1)}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </td>
          </tr>
        );
        if (openPlans === 0) return row;
        return [
          row,
          <tr key={`${workType.id}-plans`}>
            <td className={cellClass} />
            <td
              className={cn(cellClass, "pb-2 text-meta text-warning")}
              colSpan={COLUMN_COUNT - 1}
            >
              진행 중인 계획 {openPlans}건이 있습니다. 새 계획·기록에서는
              빠지고, 이미 만든 계획은 그대로 실행할 수 있습니다.
            </td>
          </tr>,
        ];
      })}
      <NewWorkTypeRow
        saving={saving}
        templates={templates}
        onCreate={createWorkType}
      />
    </tbody>
  );
}

const NEW_FORM_ID = "new-work-type";

function NewWorkTypeRow({
  saving,
  templates,
  onCreate,
}: {
  saving: boolean;
  templates: WorkTypeTemplate[];
  onCreate: WorkTypeSettings["createWorkType"];
}) {
  const [name, setName] = useState("");
  const [template, setTemplate] = useState<WorkTypeTemplate>("MEMO");

  async function submit() {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await onCreate({ name: trimmed, template });
      setName("");
      setTemplate("MEMO");
    } catch {
      // The hook exposes the error message; keep the typed name for a retry.
    }
  }

  return (
    <tr>
      <td className={editCell}>
        {/* A form cannot span the cells of a row, so the controls name it. */}
        <form
          id={NEW_FORM_ID}
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        />
      </td>
      <td className={editCell}>
        <Input
          aria-label="새 일반 작업 이름"
          className="h-8"
          form={NEW_FORM_ID}
          placeholder="새 일반 작업 이름"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </td>
      <td className={editCell}>
        <TemplateSelect
          className="h-8"
          label="새 일반 작업 입력 양식"
          templates={templates}
          value={template}
          onChange={setTemplate}
        />
      </td>
      <td className={editCell} colSpan={2}>
        <Button
          disabled={saving || !name.trim()}
          form={NEW_FORM_ID}
          type="submit"
          variant="outline"
        >
          일반 작업 추가
        </Button>
      </td>
    </tr>
  );
}

function FixedRows({
  description,
  title,
  workTypes,
}: {
  description: string;
  title: string;
  workTypes: WorkType[];
}) {
  if (workTypes.length === 0) return null;
  return (
    <tbody>
      <GroupRow
        title={title}
        count={workTypes.length}
        description={description}
      />
      {workTypes.map((workType, index) => (
        <tr key={workType.id}>
          <td className={cn(readCell, "pl-0")}>
            <RowNumber>{index + 1}</RowNumber>
          </td>
          <td className={cn(readCell, "font-semibold")}>{workType.name}</td>
          <td className={readCell}>
            {getWorkTypeTemplateLabel(workType.template)}
          </td>
          <td
            className={cn(readCell, "whitespace-nowrap text-muted-foreground")}
          >
            {workType.active ? "고정" : "미사용"}
          </td>
          <td className={readCell} />
        </tr>
      ))}
    </tbody>
  );
}
