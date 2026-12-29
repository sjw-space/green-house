import { queryOptions } from "@tanstack/react-query";
import type { SalesSlip } from "@/entities/farm/types";
import { requestApi } from "@/shared/api/client";
import type { components } from "@/shared/api/generated/openapi";
import type { SlipCorrectionInput } from "../../lib/slipCorrection";

import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";

type Schemas = components["schemas"];
export type SlipCorrectionPreview =
  Schemas["SalesSlipCorrectionPreviewResponse"];

/** 고칠 수 있는 칸과 고칠 수 없는 이유. */
export function slipCorrectionStateOptions(salesSlipId: number) {
  return queryOptions({
    queryKey: salesQueryKeys.slips.correctionState(salesSlipId),
    queryFn: ({ signal }) =>
      requestApi<Schemas["SalesSlipCorrectionStateResponse"]>(
        `/sales-slips/${salesSlipId}/correction`,
        { signal },
      ),
    // 창을 열 때마다 지금 상태를 다시 묻는다.
    gcTime: 0,
    staleTime: 0,
  });
}

const TYPING_PAUSE_MS = 250;

/** 저장하면 바뀔 수량·금액. 입력하는 동안에는 마지막 값만 조회한다. */
export function slipCorrectionPreviewOptions(
  salesSlipId: number,
  input: SlipCorrectionInput | undefined,
) {
  return queryOptions({
    queryKey: salesQueryKeys.slips.correctionPreview(salesSlipId, input),
    queryFn: async ({ signal }) => {
      await new Promise((resolve) => setTimeout(resolve, TYPING_PAUSE_MS));
      signal.throwIfAborted();
      return requestApi<SlipCorrectionPreview>(
        `/sales-slips/${salesSlipId}/corrections/preview`,
        { ...jsonBody(input, "POST"), signal },
      );
    },
    enabled: input !== undefined,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
}

export function correctSalesSlip(
  salesSlipId: number,
  request: Schemas["SalesSlipCorrectionRequest"],
) {
  return requestApi<SalesSlip>(
    `/sales-slips/${salesSlipId}/corrections`,
    jsonBody(request, "POST"),
  );
}

export function slipCorrectionHistoryOptions(
  salesSlipId: number,
  page: number,
) {
  return queryOptions({
    queryKey: salesQueryKeys.slips.corrections(salesSlipId, page),
    queryFn: ({ signal }) =>
      requestApi<Schemas["PageResponseSalesSlipCorrectionRecordResponse"]>(
        `/sales-slips/${salesSlipId}/corrections?page=${page}&size=10`,
        { signal },
      ),
  });
}

export function updateSlipInternalMemo(
  salesSlipId: number,
  internalMemo: string | null,
) {
  return requestApi<SalesSlip>(
    `/sales-slips/${salesSlipId}/internal-memo`,
    jsonBody({ internalMemo }, "PUT"),
  );
}

function jsonBody(body: unknown, method: "POST" | "PUT"): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
