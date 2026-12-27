import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import type { WorkOperation } from "@/entities/farm/types";
import type { WorkOperationRelationKind } from "../../lib/workOperationRelations";
import { workOperationRelationsQueryOptions } from "../../model/workRecordQueryOptions";
import { operationStatusLabel } from "../common/workOperationLabels";
import { SectionTitle } from "../detail/WorkOperationDetailText";

/** The operations wider screens list below the work list, inside the phone detail. */
export function PhoneRelatedWork({
  operation,
  onSelect,
}: {
  operation: WorkOperation;
  onSelect: (operationId: number) => void;
}) {
  // Only lists carry the counts, so ask for both and show what comes back.
  return (
    <>
      <RelatedList
        kind="CREATION_BATCH"
        title="함께 등록한 작업"
        operationId={operation.id}
        onSelect={onSelect}
      />
      <RelatedList
        kind="LINKED"
        title="연관 작업"
        operationId={operation.id}
        onSelect={onSelect}
      />
    </>
  );
}

function RelatedList({
  kind,
  operationId,
  title,
  onSelect,
}: {
  kind: WorkOperationRelationKind;
  operationId: number;
  title: string;
  onSelect: (operationId: number) => void;
}) {
  const query = useQuery(workOperationRelationsQueryOptions(operationId, kind));
  const related = (query.data ?? []).filter((item) => item.id !== operationId);
  if (query.isPending || (query.isSuccess && related.length === 0)) return null;
  return (
    <div className="border-t border-border pt-4">
      <SectionTitle>{title}</SectionTitle>
      {query.isError ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          관련 작업을 불러오지 못했습니다.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void query.refetch()}
          >
            다시 조회
          </button>
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border-subtle rounded-md border border-border bg-white">
          {related.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left"
                onClick={() => onSelect(item.id)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[#26352b]">
                    {item.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {item.plannedStartDate} · {item.workType} ·{" "}
                    {operationStatusLabel(item.status)}
                  </span>
                </span>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
