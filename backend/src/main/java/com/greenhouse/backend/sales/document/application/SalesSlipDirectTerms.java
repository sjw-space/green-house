package com.greenhouse.backend.sales.document.application;

import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import com.greenhouse.backend.sales.document.spi.DirectDocumentAccountingPort;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Writes the terms of a changed direct slip that no payment is allocated to. */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class SalesSlipDirectTerms {
  private final DirectDocumentAccountingPort accounting;
  private final SalesSlipRepository slips;

  void store(SalesSlip slip, int totalAmount, LocalDate expectedPaymentDate) {
    slip.applyFinancialProjection(
        totalAmount,
        expectedPaymentDate,
        slip.getPaymentMethod(),
        0L,
        (long) totalAmount,
        slip.getPaymentStatus());
    // The Direct foreign keys reference the stored items.
    slips.saveAndFlush(slip);
    accounting.storeTerms(
        new DirectDocumentAccountingPort.Terms(
            slip.getId(),
            slip.getPartnerId(),
            slip.getSaleDate(),
            slip.getExpectedPaymentDate(),
            slip.getPaymentMethod(),
            slip.getPaymentStatus(),
            slip.getItems().stream()
                .map(
                    item ->
                        new DirectDocumentAccountingPort.Price(
                            item.getId(), item.getQuantity(), item.getUnitPrice()))
                .toList()));
  }

  void updateReceivable(Long partnerId) {
    accounting.updateReceivable(partnerId, slips.sumDirectReceivableByPartnerId(partnerId), null);
  }
}
