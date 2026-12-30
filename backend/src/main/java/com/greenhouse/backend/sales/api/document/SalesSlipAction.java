package com.greenhouse.backend.sales.api.document;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "SalesSlipAction")
public enum SalesSlipAction {
  EDIT,
  COMPLETE,
  CANCEL,
  /** 완료된 전표의 정정 대상. 지금 막힌 이유는 정정 조회가 알려 준다. */
  CORRECT,
  CONFIRM_PAYMENT
}
