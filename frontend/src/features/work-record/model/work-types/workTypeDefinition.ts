import type { components } from "@/shared/api/generated/openapi";
import type { WorkType, WorkTypeWorkflow } from "@/entities/farm/types";

type WorkWorkflowKind = NonNullable<
  components["schemas"]["WorkTypeResponse"]["workflow"]
>;

type WorkExecutionKind = Exclude<WorkTypeWorkflow, "GENERIC">;

export type WorkRecordResultKind = Exclude<WorkWorkflowKind, "GENERIC">;

type WorkTypeDefinition = {
  category: "GENERAL" | "STRUCTURE_CHANGE" | null;
  execution: WorkExecutionKind | null;
  recordResult: WorkRecordResultKind | null;
  targetSource: NonNullable<
    components["schemas"]["WorkTypeResponse"]["targetSource"]
  >;
  workflow: WorkWorkflowKind;
};

export function getWorkTypeDefinition(
  workType: Pick<WorkType, "targetSource" | "workflow"> | null | undefined,
): WorkTypeDefinition {
  const workflow = workType?.workflow ?? "GENERIC";
  const execution = getWorkExecutionKind(workflow);
  return {
    category: workType
      ? workflow === "GENERIC"
        ? "GENERAL"
        : "STRUCTURE_CHANGE"
      : null,
    execution,
    recordResult: execution,
    targetSource: workType?.targetSource ?? "ORCHID_GROUP",
    workflow,
  };
}

export function getWorkExecutionKind(
  workflow: WorkTypeWorkflow,
): WorkExecutionKind | null {
  return workflow === "GENERIC" ? null : workflow;
}
