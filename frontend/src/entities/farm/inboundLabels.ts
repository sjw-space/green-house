import type { components, operations } from "@/shared/api/generated/openapi";

export const INBOUND_TYPE_LABELS: Record<
  NonNullable<
    components["schemas"]["InboundRecordCreateRequest"]["inboundType"]
  >,
  string
> = {
  FLASK_SEEDLING: "유리병 모종",
  POTTED_SEEDLING: "포트 모종",
  PRODUCT_POT: "상품분",
  SAMPLE: "샘플",
  ETC: "기타",
};

export const INBOUND_STATUS_LABELS: Record<
  NonNullable<
    NonNullable<
      operations["getInboundRecords"]["parameters"]["query"]
    >["status"]
  >,
  string
> = {
  POTTING_PENDING: "포트작업대기",
  POTTING_IN_PROGRESS: "작업중",
  PLACED: "배치완료",
  CANCELED: "취소",
};
