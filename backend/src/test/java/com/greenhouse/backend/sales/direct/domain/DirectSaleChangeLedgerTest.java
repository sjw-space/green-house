package com.greenhouse.backend.sales.direct.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.common.exception.ConflictException;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class DirectSaleChangeLedgerTest {
  private static final LocalDate DAY = LocalDate.of(2026, 6, 20);

  @Test
  void canceledChangesNoLongerDependOnTheOriginalQuantityAndPrice() {
    var history =
        List.of(
            change(1, DirectSaleChangeType.PRICE_ADJUSTMENT, null, null, 8, 1000, 900, -800),
            change(2, DirectSaleChangeType.RETURN, 1L, null, 5, 900, 0, -4500),
            change(3, DirectSaleChangeType.CANCEL, 1L, 2L, 5, 900, 0, 4500),
            change(4, DirectSaleChangeType.CANCEL, null, 1L, 8, 1000, 900, 800));

    // Corrected from 10 at 1,000 to 4 at 1,200 after everything was canceled.
    var ledger = new DirectSaleChangeLedger(List.of(new DirectSalePrice(7L, 4, 1200)), history);

    assertThat(ledger.total()).isEqualTo(4800);
    assertThat(ledger.portions())
        .containsExactly(new DirectSaleChangeLedger.Portion(7L, null, 4, 1200));
    assertThat(ledger.returnedPortions()).isEmpty();
    assertThat(ledger.canCancel(1L)).isFalse();
    assertThat(ledger.isCanceled(2L)).isTrue();
  }

  @Test
  void aChangeMadeBetweenAChangeAndItsCancellationStays() {
    var ledger =
        new DirectSaleChangeLedger(
            List.of(new DirectSalePrice(7L, 10, 1000)),
            List.of(
                change(1, DirectSaleChangeType.PRICE_ADJUSTMENT, null, null, 4, 1000, 900, -400),
                change(2, DirectSaleChangeType.RETURN, null, null, 3, 1000, 0, -3000),
                change(3, DirectSaleChangeType.CANCEL, null, 1L, 4, 1000, 900, 400)));

    assertThat(ledger.total()).isEqualTo(7000);
    assertThat(ledger.portions())
        .containsExactly(new DirectSaleChangeLedger.Portion(7L, null, 7, 1000));
    assertThat(ledger.canCancel(2L)).isTrue();
  }

  @Test
  void refusesHistoryThatDoesNotAddUp() {
    var adjusted = change(1, DirectSaleChangeType.PRICE_ADJUSTMENT, null, null, 4, 1000, 900, -400);
    var cancel = change(3, DirectSaleChangeType.CANCEL, null, 1L, 4, 1000, 900, 400);
    assertInvalid(adjusted, change(3, DirectSaleChangeType.CANCEL, null, 1L, 4, 1000, 900, 300));
    assertInvalid(
        adjusted, cancel, change(4, DirectSaleChangeType.CANCEL, null, 1L, 4, 1000, 900, 400));
    assertInvalid(
        change(1, DirectSaleChangeType.PRICE_ADJUSTMENT, null, null, 4, 1000, 900, -300),
        change(3, DirectSaleChangeType.CANCEL, null, 1L, 4, 1000, 900, 300));
    // The return still stands on the portion the cancellation would take away.
    assertInvalid(
        adjusted, change(2, DirectSaleChangeType.RETURN, 1L, null, 1, 900, 0, -900), cancel);
  }

  private static void assertInvalid(DirectSaleChange... history) {
    assertThatThrownBy(
            () ->
                new DirectSaleChangeLedger(
                    List.of(new DirectSalePrice(7L, 10, 1000)), List.of(history)))
        .isInstanceOf(ConflictException.class);
  }

  private static DirectSaleChange change(
      long id,
      DirectSaleChangeType type,
      Long source,
      Long canceled,
      int quantity,
      int before,
      int after,
      long delta) {
    var change =
        new DirectSaleChange(
            1L,
            7L,
            type,
            source,
            canceled,
            quantity,
            before,
            after,
            delta,
            0,
            DAY,
            "사유",
            "key" + id,
            "fingerprint",
            DAY.atStartOfDay());
    ReflectionTestUtils.setField(change, "id", id);
    return change;
  }
}
