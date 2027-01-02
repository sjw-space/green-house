"use client";

import { ArrowDown, ArrowUp, ChevronDown, Plus } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import type { WorkType, WorkTypeTemplate } from "@/entities/farm/types";
import { getWorkTypeTemplateLabel } from "@/entities/farm/workTypes";
import { SETTINGS_ROUTE } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { CardCell, CardFields, CardRow } from "@/shared/ui/CardFields";
import { InlineError } from "@/shared/ui/InlineError";
import { PhoneRow } from "@/shared/ui/PhoneRow";
import { PhoneSection } from "@/shared/ui/PhoneSection";
import { PhoneBack } from "@/shared/ui/PhoneTopBar";
import { Button } from "@/shared/ui/primitives/button";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import { Input } from "@/shared/ui/primitives/input";
import { SheetActions, SheetContent } from "@/shared/ui/primitives/sheet";
import { groupWorkTypes } from "../../lib/workTypeGroups";
import type { WorkTypeSettings } from "../../model/useWorkTypeSettings";
import { TemplateSelect } from "../TemplateSelect";

/** The work types as lines; one that can be changed opens below its line. */
export function MobileWorkTypeSettings({
  settings,
}: {
  settings: WorkTypeSettings;
}) {
  const { workTypes, loading, errorMessage } = settings;
  const groups = groupWorkTypes(workTypes);
  const activeCount = workTypes.filter((workType) => workType.active).length;

  return (
    <div className="flex-1">
      <PhoneBack
        label="설정"
        title="작업 유형"
        note={loading ? null : `${activeCount}개 사용 중`}
        href={SETTINGS_ROUTE.root}
      />
      <p className="px-3 py-2.5 text-sm break-keep text-muted-foreground">
        바꾸면 바로 저장되고 작업 등록 화면에 반영됩니다.
      </p>
      {errorMessage ? (
        <InlineError className="mx-3 mb-3">{errorMessage}</InlineError>
      ) : null}
      {loading ? (
        <p className="p-3 text-[0.9375rem] text-muted-foreground">
          불러오는 중입니다.
        </p>
      ) : (
        <>
          <GeneralWorkTypes settings={settings} workTypes={groups.GENERAL} />
          <FixedWorkTypes
            title="구조 변경 작업"
            workTypes={groups.STRUCTURE_CHANGE}
          />
          <FixedWorkTypes
            title="직접 등록하지 않는 유형"
            workTypes={groups.NOT_REGISTERED}
          />
        </>
      )}
    </div>
  );
}

function GeneralWorkTypes({
  settings,
  workTypes,
}: {
  settings: WorkTypeSettings;
  workTypes: WorkType[];
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  return (
    <PhoneSection
      className="border-t"
      label="일반 작업"
      title="일반 작업"
      note={`${workTypes.length}개`}
    >
      <ol>
        {workTypes.map((workType, index) => {
          const open = workType.id === openId;
          const locked = !workType.templateEditable;
          return (
            <li key={workType.id} className="border-b border-border-subtle">
              <button
                type="button"
                aria-expanded={open}
                className="flex min-h-14 w-full items-start gap-2 px-3 py-2 text-left active:bg-panel"
                onClick={() => setOpenId(open ? null : workType.id)}
              >
                <Number>{index + 1}</Number>
                <span className="min-w-0 flex-1">
                  <PhoneRow
                    title={workType.name}
                    status={workType.active ? "사용" : "미사용"}
                    sub={`${getWorkTypeTemplateLabel(workType.template)}${locked ? " · 기록 있음" : ""}`}
                    muted={!workType.active}
                  />
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 -mr-1 size-5 shrink-0 text-foreground-subtle",
                    open && "rotate-180",
                  )}
                />
              </button>
              {open ? (
                <WorkTypeEditor
                  first={index === 0}
                  last={index === workTypes.length - 1}
                  settings={settings}
                  workType={workType}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <div className="px-3 py-2.5">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full text-[0.9375rem]"
          onClick={() => setAdding(true)}
        >
          <Plus className="size-4" aria-hidden="true" />
          일반 작업 추가
        </Button>
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <SheetContent title="일반 작업 추가">
          <NewWorkTypeForm
            settings={settings}
            onDone={() => setAdding(false)}
          />
        </SheetContent>
      </Dialog>
    </PhoneSection>
  );
}

function WorkTypeEditor({
  workType,
  settings,
  first,
  last,
}: {
  workType: WorkType;
  settings: WorkTypeSettings;
  first: boolean;
  last: boolean;
}) {
  const { saving, customTypeTemplates, updateWorkType, move } = settings;
  const [draft, setDraft] = useState<string | null>(null);
  const editable = workType.settingsEditable;
  const openPlans = workType.active ? 0 : workType.openOperationCount;

  function commitName() {
    const name = draft?.trim();
    setDraft(null);
    if (name && name !== workType.name) updateWorkType(workType, { name });
  }

  return (
    <div className="flex flex-col gap-2 pr-3 pb-3 pl-10.5">
      <CardFields>
        <CardRow>
          <CardCell as="label" label="이름">
            <Input
              aria-label={`${workType.name} 이름`}
              disabled={saving || !editable}
              value={draft ?? workType.name}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commitName}
            />
          </CardCell>
          <CardCell label="입력 양식">
            {editable && workType.templateEditable ? (
              <TemplateSelect
                className=""
                disabled={saving}
                label={`${workType.name} 입력 양식`}
                templates={customTypeTemplates}
                value={workType.template}
                onChange={(template) => updateWorkType(workType, { template })}
              />
            ) : (
              <span className="flex items-center justify-between gap-2">
                {getWorkTypeTemplateLabel(workType.template)}
                <span className="text-sm text-muted-foreground">
                  기록이 있어 고정
                </span>
              </span>
            )}
          </CardCell>
          <CardCell as="label" label="사용">
            <input
              type="checkbox"
              aria-label={`${workType.name} 사용`}
              className="size-5.5 accent-primary"
              checked={workType.active}
              disabled={saving || !editable}
              onChange={(event) =>
                updateWorkType(workType, { active: event.target.checked })
              }
            />
          </CardCell>
        </CardRow>
      </CardFields>
      {openPlans > 0 ? (
        <p className="text-sm break-keep text-warning">
          진행 중인 계획 {openPlans}건이 있습니다. 새 계획·기록에서는 빠지고,
          이미 만든 계획은 그대로 실행할 수 있습니다.
        </p>
      ) : null}
      <div className="flex gap-2 *:h-11 *:flex-1 *:text-[0.9375rem]">
        <Button
          type="button"
          variant="outline"
          aria-label={`${workType.name} 위로 이동`}
          disabled={saving || !editable || first}
          onClick={() => move(workType, -1)}
        >
          <ArrowUp aria-hidden="true" />
          위로
        </Button>
        <Button
          type="button"
          variant="outline"
          aria-label={`${workType.name} 아래로 이동`}
          disabled={saving || !editable || last}
          onClick={() => move(workType, 1)}
        >
          <ArrowDown aria-hidden="true" />
          아래로
        </Button>
      </div>
    </div>
  );
}

function NewWorkTypeForm({
  settings,
  onDone,
}: {
  settings: WorkTypeSettings;
  onDone: () => void;
}) {
  const { createWorkType, customTypeTemplates, errorMessage, saving } =
    settings;
  const [name, setName] = useState("");
  const [template, setTemplate] = useState<WorkTypeTemplate>("MEMO");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await createWorkType({ name: trimmed, template });
      onDone();
    } catch {
      // The hook exposes the error message; keep the typed name for a retry.
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => void submit(event)}
    >
      <DialogDescription className="sr-only">
        이름과 입력 양식을 정해 일반 작업을 추가합니다.
      </DialogDescription>
      <CardFields>
        <CardRow>
          <CardCell as="label" label="이름">
            <Input
              aria-label="새 일반 작업 이름"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </CardCell>
          <CardCell as="label" label="입력 양식">
            <TemplateSelect
              className=""
              label="새 일반 작업 입력 양식"
              templates={customTypeTemplates}
              value={template}
              onChange={setTemplate}
            />
          </CardCell>
        </CardRow>
      </CardFields>
      {errorMessage ? <InlineError>{errorMessage}</InlineError> : null}
      <SheetActions>
        <Button
          type="submit"
          className="h-12 w-full text-base"
          disabled={saving || !name.trim()}
        >
          추가
        </Button>
      </SheetActions>
    </form>
  );
}

function FixedWorkTypes({
  title,
  workTypes,
}: {
  title: string;
  workTypes: WorkType[];
}) {
  if (workTypes.length === 0) return null;
  return (
    <PhoneSection
      label={title}
      title={title}
      note={`${workTypes.length}개 · 바꿀 수 없음`}
    >
      <ol>
        {workTypes.map((workType, index) => (
          <li
            key={workType.id}
            className="flex min-h-11 items-center gap-2 border-b border-border-subtle px-3 py-1.5"
          >
            <Number>{index + 1}</Number>
            <span className="min-w-0 flex-1 truncate text-base">
              {workType.name}
            </span>
            <span className="shrink-0 text-sm text-muted-foreground">
              {getWorkTypeTemplateLabel(workType.template)}
              {workType.active ? null : " · 미사용"}
            </span>
          </li>
        ))}
      </ol>
    </PhoneSection>
  );
}

function Number({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="w-5.5 shrink-0 text-right text-sm leading-6 text-muted-foreground tabular-nums"
    >
      {children}
    </span>
  );
}
