package com.greenhouse.backend.sales.api.document;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

/** 직접 판매에서 실제로 받은 단가 이력. 경매 출하는 전표에 단가가 없어 포함하지 않는다. */
public interface DirectPriceHistoryApi {

  /**
   * 기준일까지 1년 동안 출고 완료한 품목의 품종·규격별 단가 범위. 무상 품목과 반품 행은 제외한다.
   *
   * @param asOf 기준일. {@code null}이면 오늘(농장 업무일)
   */
  List<PriceRange> rangesInYearUntil(Collection<Long> varietyIds, LocalDate asOf);

  /**
   * @param count 범위를 이루는 품목 행 수
   */
  record PriceRange(Long varietyId, SalesSpecGrade spec, int lowest, int highest, long count) {
    public PriceRange merge(PriceRange other) {
      return new PriceRange(
          varietyId,
          spec.equals(other.spec) ? spec : SalesSpecGrade.UNSPECIFIED,
          Math.min(lowest, other.lowest),
          Math.max(highest, other.highest),
          count + other.count);
    }
  }
}
