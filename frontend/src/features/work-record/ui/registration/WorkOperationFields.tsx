import type { ReactNode } from "react";
import type { WorkType } from "@/entities/farm/types";
import { getWorkRecordFieldLabel } from "@/entities/farm/workTypes";
import { cn } from "@/shared/lib/cn";
import { CardCell, CardFields, CardRow } from "@/shared/ui/CardFields";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/primitives/input";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { isWorkFieldShown } from "../../model/registration/workOperationRegistration";
import type { WorkRegistration } from "../../model/registration/useWorkOperationRegistration";

const AMOUNT_FIELDS = ["materialName", "dilutionRatio", "quantity"] as const;

/** What the work is called, when it was done, by whom, and what the work type asks for. */
export function WorkOperationFields({
  registration,
  workType,
}: {
  registration: WorkRegistration;
  workType: WorkType;
}) {
  const { form, isStructureChange, registrationMode, updateForm } =
    registration;
  const plan = registrationMode === "PLAN";
  const amounts = AMOUNT_FIELDS.filter((field) =>
    isWorkFieldShown(workType, field),
  );
  const nameClassName = cn(
    "col-span-2",
    plan ? "@min-[56rem]:col-span-1" : "@3xl:col-span-1",
  );
  return (
    <CardFields className="shrink-0">
      <FieldRow
        className={
          plan
            ? "@min-[56rem]:grid-cols-[minmax(0,1.25fr)_repeat(3,minmax(0,1fr))]"
            : "@3xl:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))]"
        }
      >
        {isStructureChange ? (
          <CardCell className={nameClassName} label="작업명">
            <span className="text-muted-foreground">
              품종명 · {workType.name} (자동)
            </span>
          </CardCell>
        ) : (
          <FormField className={nameClassName} label="작업명" required>
            <Input
              required
              value={form.title}
              onChange={(event) => updateForm("title", event.target.value)}
            />
          </FormField>
        )}
        <FormField label={plan ? "시작일" : "작업일"} required>
          <Input
            required
            type="date"
            value={form.plannedStartDate}
            onChange={(event) =>
              updateForm("plannedStartDate", event.target.value)
            }
          />
        </FormField>
        {plan ? (
          <FormField label="종료 예정일">
            <Input
              type="date"
              value={form.plannedEndDate}
              onChange={(event) =>
                updateForm("plannedEndDate", event.target.value)
              }
            />
          </FormField>
        ) : null}
        <FormField
          className={plan ? "col-span-2 @min-[56rem]:col-span-1" : undefined}
          label="작업자"
        >
          <Input
            value={form.worker}
            onChange={(event) => updateForm("worker", event.target.value)}
          />
        </FormField>
      </FieldRow>
      {amounts.length ? (
        <FieldRow
          className={
            {
              1: "grid-cols-1",
              2: "@3xl:grid-cols-[minmax(0,1.6fr)_minmax(0,2fr)]",
              3: "@3xl:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))]",
            }[amounts.length]
          }
        >
          {amounts.map((field, index) => (
            <FormField
              key={field}
              className={index === 2 ? "col-span-2 @3xl:col-span-1" : undefined}
              label={getWorkRecordFieldLabel(workType.template, field)}
            >
              <Input
                value={form[field]}
                onChange={(event) => updateForm(field, event.target.value)}
              />
            </FormField>
          ))}
        </FieldRow>
      ) : null}
      <CardRow>
        <FormField label="메모">
          <Textarea
            rows={1}
            value={form.memo}
            onChange={(event) => updateForm("memo", event.target.value)}
          />
        </FormField>
      </CardRow>
    </CardFields>
  );
}

/**
 * A `CardRow` whose columns follow the width of the form, not of the screen: the list beside it
 * takes a part. Every field draws the rules before it, and those at the edge are cut off.
 */
function FieldRow({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden border-border-subtle not-first:border-t">
      <div
        className={cn(
          "grid grid-cols-2 [&>*]:before:absolute [&>*]:before:top-1/2 [&>*]:before:-left-px [&>*]:before:h-3.5 [&>*]:before:w-px [&>*]:before:-translate-y-1/2 [&>*]:before:bg-input [&>*]:after:absolute [&>*]:after:inset-x-0 [&>*]:after:-top-px [&>*]:after:h-px [&>*]:after:bg-border-subtle",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
