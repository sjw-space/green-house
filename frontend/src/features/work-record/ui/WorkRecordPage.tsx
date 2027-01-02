"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { DataTableCreateButton } from "@/shared/ui/DataTableCreateButton";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import {
  businessMonth,
  readWorkRecordUrlState,
  setWorkWorkspaceView,
  type WorkWorkspaceView,
} from "../lib/workRecordUrlState";
import { useWorkRecordInvalidation } from "../model/useWorkRecordInvalidation";
import { WorkOperationCalendarView } from "./calendar/WorkOperationCalendarView";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { WorkOperationListView } from "./list/WorkOperationListView";
import { WorkOperationRegistrationDialog } from "./registration/WorkOperationRegistrationDialog";

export function WorkRecordPage() {
  const { invalidateWorkData } = useWorkRecordInvalidation();
  const [showOperationForm, setShowOperationForm] = useState(false);
  const searchParams = useSearchParams();
  const writeUrlParams = useUrlSearchParamsWriter();
  const { businessDate } = useRuntimeContext();
  const urlState = readWorkRecordUrlState(
    searchParams,
    businessMonth(businessDate),
  );

  function changeView(view: WorkWorkspaceView) {
    writeUrlParams((params) => {
      setWorkWorkspaceView(params, view, {
        defaultMonth: urlState.month,
      });
    });
  }

  const headerActions = (
    <DataTableCreateButton
      className="max-md:hidden"
      onClick={() => setShowOperationForm(true)}
    >
      작업 등록
    </DataTableCreateButton>
  );

  const viewControl = (
    <div className="flex items-center justify-between gap-3">
      <SegmentedControl
        label="보기 방식"
        options={[
          { value: "LIST", label: <ViewLabel>목록</ViewLabel> },
          { value: "CALENDAR", label: <ViewLabel>달력</ViewLabel> },
        ]}
        value={urlState.view}
        onChange={changeView}
      />
      {/* The registration form has no phone version yet (docs/08-roadmap.md). */}
      <span className="text-sm text-muted-foreground md:hidden">
        등록은 PC·태블릿에서
      </span>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {showOperationForm ? (
        <WorkOperationRegistrationDialog
          onClose={() => setShowOperationForm(false)}
          onSaved={() => void invalidateWorkData()}
        />
      ) : null}

      {urlState.view === "LIST" ? (
        <WorkOperationListView
          headerActions={headerActions}
          routeState={urlState}
          viewControl={viewControl}
        />
      ) : (
        <WorkOperationCalendarView
          headerActions={headerActions}
          routeState={urlState}
          viewControl={viewControl}
        />
      )}
    </div>
  );
}

function ViewLabel({ children }: { children: string }) {
  return (
    <>
      {children}
      <span className="sr-only"> 보기</span>
    </>
  );
}
