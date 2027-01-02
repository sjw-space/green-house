import { useQuery } from "@tanstack/react-query";
import type { WorkOperation } from "@/entities/farm/types";
import type { WorkOperationRelationKind } from "../../lib/workOperationRelations";
import { workOperationRelationsQueryOptions } from "../../model/workRecordQueryOptions";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { PhoneRow } from "@/shared/ui/PhoneRow";
import { WorkStatusBadge } from "../common/WorkStatusBadge";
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
    <div className="-mx-(--pane-x) mt-4 border-t border-border-strong px-(--pane-x) pt-3">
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
        <ul className="-mx-(--pane-x) mt-1">
          {related.map((item) => (
            <li
              key={item.id}
              className="border-b border-border-subtle first:border-t"
            >
              <button
                type="button"
                className="block w-full px-(--pane-x) py-2.5 text-left"
                onClick={() => onSelect(item.id)}
              >
                <PhoneRow
                  title={item.title}
                  status={<WorkStatusBadge status={item.status} />}
                  sub={`${formatShortDate(item.plannedStartDate)} · ${item.workType}`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
