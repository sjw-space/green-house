package com.greenhouse.backend.sales.document.application;

import static com.greenhouse.backend.sales.document.domain.QSalesSlip.salesSlip;

import com.greenhouse.backend.sales.api.document.SalesMetricsApi;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class SalesMetricsReader implements SalesMetricsApi {

  private final JPAQueryFactory queryFactory;

  @Override
  public long sumSales(LocalDate from, LocalDate to) {
    return queryFactory
        .select(salesSlip.totalAmount.sum().longValue().coalesce(0L))
        .from(salesSlip)
        .where(completedInPeriod(from, to))
        .fetchOne();
  }

  @Override
  public long countCompletedSlips(LocalDate from, LocalDate to) {
    return queryFactory
        .select(salesSlip.id.count())
        .from(salesSlip)
        .where(completedInPeriod(from, to))
        .fetchOne();
  }

  @Override
  public long countDraftSlips() {
    return queryFactory
        .select(salesSlip.id.count())
        .from(salesSlip)
        .where(salesSlip.salesStatus.eq(SalesSlip.STATUS_DRAFT))
        .fetchOne();
  }

  @Override
  public Outstanding outstanding() {
    var count = salesSlip.id.count();
    var amount = salesSlip.remainingAmount.sum().coalesce(0L);
    var row =
        queryFactory
            .select(count, amount)
            .from(salesSlip)
            .where(completed(), salesSlip.remainingAmount.gt(0L))
            .fetchOne();
    return new Outstanding(row.get(count), row.get(amount));
  }

  private BooleanExpression completedInPeriod(LocalDate from, LocalDate to) {
    return salesSlip.saleDate.between(from, to).and(completed());
  }

  private BooleanExpression completed() {
    return salesSlip.salesStatus.in(
        SalesSlip.STATUS_DIRECT_OUTBOUND_COMPLETED, SalesSlip.STATUS_AUCTION_SHIPMENT_COMPLETED);
  }
}
