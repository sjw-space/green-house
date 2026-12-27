"use client";

import { ArrowDown, ArrowUp, Lock, Plus } from "lucide-react";
import { useState } from "react";
import type { WorkType, WorkTypeTemplate } from "@/entities/farm/types";
import { getWorkTypeTemplateLabel } from "@/entities/farm/workTypes";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { groupWorkTypes } from "../lib/workTypeGroups";
import { useWorkTypeSettings } from "../model/useWorkTypeSettings";

type WorkTypePatch = Partial<Pick<WorkType, "name" | "template" | "active">>;
type CreateWorkType = (payload: {
  name: string;
  template: WorkTypeTemplate;
}) => Promise<unknown>;

const GENERAL_ROW_COLUMNS =
  "grid items-center gap-2 lg:grid-cols-[minmax(0,1fr)_15rem_6.5rem_5.75rem]";

export function WorkTypeSettingsSection() {
  const {
    workTypes,
    customTypeTemplates,
    loading,
    saving,
    errorMessage,
    createWorkType,
    updateWorkType,
    move,
  } = useWorkTypeSettings();
  const groups = groupWorkTypes(workTypes);
  const activeCount = workTypes.filter((workType) => workType.active).length;

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-md border border-[#d7ddd4] bg-white shadow-sm">
      {/* Phones: the count sits beside the title and the description gets the full width. */}
      <header className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4 max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-1">
        <div className="max-lg:contents">
          <h2 className="text-xl font-semibold">작업 유형</h2>
          <p className="mt-1 text-sm text-[#5c6a60] max-lg:col-span-2 max-lg:row-start-2 max-lg:mt-0">
            작업 등록 화면과 같은 구분으로 보여 줍니다. 바꾸면 바로 저장되고
            작업 등록 화면에 반영됩니다.
          </p>
        </div>
        <div className="shrink-0 rounded-md bg-secondary px-3 py-2 text-sm font-semibold text-[#246b38]">
          {activeCount}개 사용 중
        </div>
      </header>

      {errorMessage ? (
        <p
          role="alert"
          className="mx-5 mt-3 rounded-md bg-destructive-soft p-3 text-sm text-[#9b341e]"
        >
          {errorMessage}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-4">
        {loading ? (
          <p className="text-sm text-muted-foreground">불러오는 중입니다.</p>
        ) : (
          <>
            <GeneralWorkTypes
              workTypes={groups.GENERAL}
              templates={customTypeTemplates}
              saving={saving}
              onCreate={createWorkType}
              onUpdate={updateWorkType}
              onMove={move}
            />
            <FixedWorkTypes
              id="structure-change-work-types"
              title="구조 변경 작업"
              description="난 묶음의 수량·위치를 바꾸는 작업이라 이름·양식·사용 여부를 바꿀 수 없습니다."
              workTypes={groups.STRUCTURE_CHANGE}
            />
            <FixedWorkTypes
              id="not-registered-work-types"
              title="직접 등록하지 않는 유형"
              description="작업 등록 화면에 나오지 않습니다. 다른 화면의 처리 결과로 기록됩니다."
              workTypes={groups.NOT_REGISTERED}
            />
          </>
        )}
      </div>
    </section>
  );
}

function GeneralWorkTypes({
  workTypes,
  templates,
  saving,
  onCreate,
  onUpdate,
  onMove,
}: {
  workTypes: WorkType[];
  templates: WorkTypeTemplate[];
  saving: boolean;
  onCreate: CreateWorkType;
  onUpdate: (workType: WorkType, patch: WorkTypePatch) => void;
  onMove: (workType: WorkType, direction: -1 | 1) => void;
}) {
  const [nameDrafts, setNameDrafts] = useState<Record<number, string>>({});

  function commitName(workType: WorkType) {
    const draft = nameDrafts[workType.id];
    setNameDrafts(({ [workType.id]: _dropped, ...rest }) => rest);
    const name = draft?.trim();
    if (!name || name === workType.name) return;
    onUpdate(workType, { name });
  }

  return (
    <section aria-labelledby="general-work-types">
      <GroupHeading
        id="general-work-types"
        title="일반 작업"
        description="이름·입력 양식·사용 여부·순서를 바꿀 수 있습니다. 순서는 이 구분 안에서만 바뀝니다."
      />
      <div
        className={cn(
          GENERAL_ROW_COLUMNS,
          "mt-3 hidden px-3 text-xs font-semibold text-muted-foreground lg:grid",
        )}
        aria-hidden="true"
      >
        <span>이름</span>
        <span>입력 양식</span>
        <span>사용</span>
        <span>순서</span>
      </div>
      <ul className="mt-1 space-y-2">
        {workTypes.map((workType, index) => {
          const editable = workType.settingsEditable;
          const openPlans = workType.active ? 0 : workType.openOperationCount;
          return (
            <li
              key={workType.id}
              className="rounded-md border border-border-subtle bg-background p-3"
            >
              <div className={GENERAL_ROW_COLUMNS}>
                <Input
                  aria-label={`${workType.name} 이름`}
                  className="bg-white font-semibold"
                  disabled={saving || !editable}
                  value={nameDrafts[workType.id] ?? workType.name}
                  onChange={(event) =>
                    setNameDrafts((current) => ({
                      ...current,
                      [workType.id]: event.target.value,
                    }))
                  }
                  onBlur={() => (editable ? commitName(workType) : undefined)}
                />
                {editable && workType.templateEditable ? (
                  <TemplateSelect
                    disabled={saving}
                    label={`${workType.name} 입력 양식`}
                    templates={templates}
                    value={workType.template}
                    onChange={(template) => onUpdate(workType, { template })}
                  />
                ) : (
                  <LockedTemplate workType={workType} />
                )}
                <ActiveSwitch
                  checked={workType.active}
                  disabled={saving || !editable}
                  label={`${workType.name} 사용`}
                  onChange={(active) => onUpdate(workType, { active })}
                />
                <div className="flex gap-1">
                  <Button
                    aria-label={`${workType.name} 위로 이동`}
                    variant="outline"
                    className="h-10 flex-1 px-0"
                    type="button"
                    disabled={saving || !editable || index === 0}
                    onClick={() => onMove(workType, -1)}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    aria-label={`${workType.name} 아래로 이동`}
                    variant="outline"
                    className="h-10 flex-1 px-0"
                    type="button"
                    disabled={
                      saving || !editable || index === workTypes.length - 1
                    }
                    onClick={() => onMove(workType, 1)}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
              {openPlans > 0 ? (
                <p className="mt-2 rounded-md bg-warning-soft px-3 py-2 text-sm text-[#7a4b00]">
                  진행 중인 계획 {openPlans}건이 있습니다. 새 계획·기록에서는
                  빠지고, 이미 만든 계획은 그대로 실행할 수 있습니다.
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <NewGeneralWorkType
        templates={templates}
        saving={saving}
        onCreate={onCreate}
      />
    </section>
  );
}

function NewGeneralWorkType({
  templates,
  saving,
  onCreate,
}: {
  templates: WorkTypeTemplate[];
  saving: boolean;
  onCreate: CreateWorkType;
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
    <form
      className="mt-3 grid gap-2 rounded-md border border-dashed border-input p-3 lg:grid-cols-[minmax(0,1fr)_15rem_12.75rem]"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Input
        aria-label="새 일반 작업 이름"
        className="bg-white"
        placeholder="새 일반 작업 이름"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <TemplateSelect
        label="새 일반 작업 입력 양식"
        templates={templates}
        value={template}
        onChange={setTemplate}
      />
      <Button type="submit" className="h-10" disabled={saving || !name.trim()}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        일반 작업 추가
      </Button>
    </form>
  );
}

function FixedWorkTypes({
  id,
  title,
  description,
  workTypes,
}: {
  id: string;
  title: string;
  description: string;
  workTypes: WorkType[];
}) {
  if (workTypes.length === 0) return null;
  return (
    <section aria-labelledby={id}>
      <GroupHeading id={id} title={title} description={description} />
      <ul className="mt-3 flex flex-wrap gap-2">
        {workTypes.map((workType) => (
          <li
            key={workType.id}
            className="inline-flex items-center gap-2 rounded-md border border-border-subtle bg-background px-3 py-2 text-sm max-lg:flex-wrap max-lg:gap-y-0.5"
          >
            <Lock
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="font-semibold">{workType.name}</span>
            <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
              {getWorkTypeTemplateLabel(workType.template)}
            </span>
            {!workType.active ? (
              <span className="rounded bg-neutral-soft px-1.5 py-0.5 text-xs text-muted-foreground">
                미사용
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function GroupHeading({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description: string;
}) {
  return (
    <div>
      <h3 id={id} className="text-base font-semibold">
        {title}
      </h3>
      <p className="mt-0.5 text-sm text-[#5c6a60]">{description}</p>
    </div>
  );
}

function LockedTemplate({ workType }: { workType: WorkType }) {
  const label = getWorkTypeTemplateLabel(workType.template);
  return (
    <div
      role="group"
      aria-label={`${workType.name} 입력 양식 ${label}, 작업 기록이 있어 바꿀 수 없음`}
      className="flex h-10 items-center justify-between gap-2 rounded-md border border-input bg-neutral-soft px-3 text-sm"
    >
      <span>{label}</span>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
        <Lock className="h-3 w-3" aria-hidden="true" />
        기록 있음 · 고정
      </span>
    </div>
  );
}

function ActiveSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      aria-checked={checked}
      aria-label={label}
      className="inline-flex h-10 items-center gap-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled}
      role="switch"
      type="button"
      onClick={() => onChange(!checked)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-block h-6 w-11 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-neutral-soft ring-1 ring-input",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-[left]",
            checked ? "left-[1.375rem]" : "left-0.5",
          )}
        />
      </span>
      <span className={checked ? "text-[#246b38]" : "text-muted-foreground"}>
        {checked ? "사용" : "미사용"}
      </span>
    </button>
  );
}

function TemplateSelect({
  disabled = false,
  label,
  templates,
  value,
  onChange,
}: {
  disabled?: boolean;
  label: string;
  templates: WorkTypeTemplate[];
  value: WorkTypeTemplate;
  onChange: (value: WorkTypeTemplate) => void;
}) {
  return (
    <NativeSelect
      aria-label={label}
      className="bg-white"
      disabled={disabled}
      value={value}
      onChange={(event) => onChange(event.target.value as WorkTypeTemplate)}
    >
      {templates.map((template) => (
        <option key={template} value={template}>
          {getWorkTypeTemplateLabel(template)}
        </option>
      ))}
      {!templates.includes(value) ? (
        <option value={value}>{getWorkTypeTemplateLabel(value)}</option>
      ) : null}
    </NativeSelect>
  );
}
