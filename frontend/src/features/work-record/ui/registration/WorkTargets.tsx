import type { ReactNode } from "react";
import type { WorkOperationTarget } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DialogTable, RowNo, RowNoHead } from "@/shared/ui/DialogFrame";
import { Button } from "@/shared/ui/primitives/button";
import type { WorkRegistration } from "../../model/registration/useWorkOperationRegistration";
import type { InboundPottingCandidate } from "../../model/types";
import { workTargetAmount } from "../common/workOperationLabels";

const tableClassName =
  "max-lg:[&_:is(td,th)]:px-2 max-lg:[&_tbody_:is(td,th)]:h-12";

/** What the work is done to, and how to choose it. It scrolls in the height that is left. */
export function WorkTargets({
  registration,
}: {
  registration: WorkRegistration;
}) {
  const {
    autoSplitWorkCount,
    inboundTargets,
    isInboundPotting,
    isStructureChange,
    preview,
    registrationMode,
    targetLabel,
    targetLocked,
    targetsLoading,
  } = registration;
  const chosen = isInboundPotting ? inboundTargets.length > 0 : preview != null;
  const buttons = targetLocked ? null : (
    <div className="flex shrink-0 gap-2 max-lg:[&>button]:h-11">
      {isStructureChange ? null : (
        <Button
          variant="outline"
          onClick={() => void registration.selectFarmTarget()}
        >
          농장 전체
        </Button>
      )}
      <Button
        variant={chosen || targetsLoading ? "outline" : "default"}
        disabled={isInboundPotting && targetsLoading}
        onClick={registration.openTargetSelector}
      >
        대상 선택
      </Button>
    </div>
  );
  const notes = [
    autoSplitWorkCount > 1
      ? `품종별로 나뉘어 작업 ${autoSplitWorkCount}개가 만들어집니다.`
      : null,
    isStructureChange && registrationMode === "PLAN"
      ? "저장한 뒤 작업 상세에서 대상별로 실행하고 결과와 배치를 입력합니다."
      : null,
  ].filter(Boolean);

  return (
    <section
      aria-label="작업 대상"
      className="mt-1.5 flex min-h-48 flex-1 flex-col"
    >
      <div className="flex min-h-11 shrink-0 items-center gap-2 max-lg:min-h-14">
        <h3 className="shrink-0 text-sm font-semibold">작업 대상</h3>
        {chosen ? (
          <p
            role="status"
            className="min-w-0 flex-1 text-sm break-keep text-muted-foreground tabular-nums"
          >
            {targetLabel ? `${targetLabel} · ` : null}
            {workTargetAmount(registration)}
          </p>
        ) : null}
        {targetLocked ? (
          <p className="text-right text-meta break-keep text-muted-foreground">
            난 묶음 관리에서 고른 대상이라 여기서는 바꿀 수 없습니다.
          </p>
        ) : chosen ? (
          buttons
        ) : null}
      </div>
      {chosen ? (
        isInboundPotting ? (
          <InboundTable targets={inboundTargets} />
        ) : (
          <GroupTable registration={registration} targets={preview!.targets} />
        )
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 border-t border-border-subtle p-4 text-center text-sm break-keep text-muted-foreground">
          <EmptyText registration={registration} />
          {registration.retryTargets && !targetsLoading ? (
            <Button variant="outline" onClick={registration.retryTargets}>
              다시 불러오기
            </Button>
          ) : null}
          {buttons}
        </div>
      )}
      {chosen && notes.length ? (
        <p className="mt-2.5 shrink-0 text-sm break-keep text-foreground-subtle">
          {notes.join(" ")}
        </p>
      ) : null}
    </section>
  );
}

function EmptyText({
  registration,
}: {
  registration: WorkRegistration;
}): ReactNode {
  if (registration.targetsLoading)
    return <p role="status">대상을 불러오는 중입니다.</p>;
  if (registration.retryTargets) return <p>대상을 불러오지 못했습니다.</p>;
  if (registration.farmNotAllowed)
    return (
      <p>
        {registration.selectedWorkType?.name} 작업은 농장 전체를 한 번에 고를 수
        없습니다. 작업할 난 묶음을 고르세요.
      </p>
    );
  return (
    <p>
      {registration.isInboundPotting
        ? "포트 작업할 입고 기록을 고르세요."
        : "작업할 난 묶음을 고르세요."}
    </p>
  );
}

function GroupTable({
  registration: { excludedIds, targetLocked, toggleExcluded },
  targets,
}: {
  registration: WorkRegistration;
  targets: WorkOperationTarget[];
}) {
  return (
    <DialogTable scroll className={tableClassName}>
      <thead>
        <tr>
          {targetLocked ? null : (
            <th scope="col" className="w-10 min-w-10">
              <span className="sr-only">포함</span>
            </th>
          )}
          <RowNoHead />
          <th scope="col">품종</th>
          <th scope="col" className="lg:min-w-35">
            년생 · 화분
          </th>
          <th scope="col" className="lg:min-w-50">
            위치
          </th>
          <th scope="col" className="text-right lg:min-w-20">
            수량
          </th>
        </tr>
      </thead>
      <tbody>
        {targets.map((target, index) => {
          const id = target.orchidGroupId;
          if (id == null) return null;
          const excluded = excludedIds.has(id);
          const { houseNumber, physicalBedNumber, bedZoneName } =
            target.locationSnapshot;
          const place = `${houseNumber}동 ${physicalBedNumber}다이 ${bedZoneName}`;
          return (
            <tr
              key={id}
              className={cn(
                !targetLocked && "cursor-pointer hover:bg-panel",
                excluded && "text-muted-foreground",
              )}
              onClick={targetLocked ? undefined : () => toggleExcluded(id)}
            >
              {targetLocked ? null : (
                <td className="text-center">
                  <input
                    type="checkbox"
                    aria-label={`${index + 1}번 ${target.varietyName} ${place} 포함`}
                    checked={!excluded}
                    className="mx-auto block size-4 accent-primary max-lg:size-5"
                    onChange={() => toggleExcluded(id)}
                    onClick={(event) => event.stopPropagation()}
                  />
                </td>
              )}
              <RowNo index={index} />
              <td className="w-full py-1 break-keep">
                <span className={excluded ? undefined : "font-semibold"}>
                  {target.varietyName}
                </span>
                {excluded ? <span className="ml-2 text-meta">제외</span> : null}
              </td>
              <td className="whitespace-nowrap">
                {[
                  target.ageYearSnapshot && `${target.ageYearSnapshot}년생`,
                  target.potSizeSnapshot,
                ]
                  .filter(Boolean)
                  .join(" · ") || "-"}
              </td>
              <td className="whitespace-nowrap">{place}</td>
              <td className="text-right whitespace-nowrap">
                {target.quantitySnapshot.toLocaleString()}분
              </td>
            </tr>
          );
        })}
      </tbody>
    </DialogTable>
  );
}

function InboundTable({ targets }: { targets: InboundPottingCandidate[] }) {
  return (
    <DialogTable scroll className={tableClassName}>
      <thead>
        <tr>
          <RowNoHead />
          <th scope="col">품종</th>
          <th scope="col" className="lg:min-w-50">
            임시 위치
          </th>
          <th scope="col" className="text-right">
            예상 수량
          </th>
          <th scope="col">포트 예정일</th>
        </tr>
      </thead>
      <tbody>
        {targets.map((target, index) => (
          <tr key={target.id}>
            <RowNo index={index} />
            <td className="w-full py-1 font-semibold break-keep">
              {target.varietyName}
            </td>
            <td className="whitespace-nowrap">
              {target.tempLocation ?? "미지정"}
            </td>
            <td className="text-right whitespace-nowrap">
              {(
                target.actualQuantity ?? target.estimatedQuantity
              )?.toLocaleString() ?? "-"}
              분
            </td>
            <td className="whitespace-nowrap">
              {target.pottingDueDate
                ? formatShortDate(target.pottingDueDate)
                : "미지정"}
            </td>
          </tr>
        ))}
      </tbody>
    </DialogTable>
  );
}
