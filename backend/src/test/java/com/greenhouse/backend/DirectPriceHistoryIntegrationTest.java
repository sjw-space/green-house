package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.*;

import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi.PriceRange;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import com.greenhouse.backend.sales.document.repository.SalesSlipRepository;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

@Transactional
class DirectPriceHistoryIntegrationTest extends AbstractBackendIntegrationTest {
  private static final LocalDate DATE = LocalDate.of(2026, 3, 5);
  @Autowired JdbcTemplate jdbc;
  @Autowired DirectPriceHistoryApi history;
  @Autowired SalesSlipRepository slips;
  @Autowired BusinessPartnerRepository partners;
  private Long partnerId;

  private Variety variety(String name) {
    return varietyRepository.saveAndFlush(
        new Variety("PRICE-" + System.nanoTime(), "가격속", name, null, "4인치", true, null, null));
  }

  private void sold(
      SalesType type, String status, LocalDate date, Variety variety, String spec, int... values) {
    if (partnerId == null)
      partnerId =
          partners
              .saveAndFlush(
                  new BusinessPartner("가격 거래처", PartnerType.WHOLESALE, null, null, null, null))
              .getId();
    var slip = new SalesSlip(date, type, null, partnerId, "미입금", status, null, null);
    var item = new SalesSlipItem(null, variety.getName(), "가격속", spec, values[0], values[1], null);
    item.assignVariety(variety.getId());
    slip.addItem(item);
    slips.saveAndFlush(slip);
  }

  @Test
  void rangesCoverOneYearOfCompletedDirectSalesByNormalizedGrade() {
    var variety = variety("범위품종");
    var other = variety("다른품종");
    String done = SalesSlip.STATUS_DIRECT_OUTBOUND_COMPLETED;
    sold(SalesType.DIRECT, done, DATE, variety, "3", 5, 9_000);
    sold(SalesType.DIRECT, done, DATE.minusYears(1).plusDays(1), variety, "3대", 5, 7_000);
    sold(SalesType.DIRECT, done, DATE, variety, "-", 5, 5_000);
    sold(SalesType.DIRECT, done, DATE, other, null, 5, 100);
    // Free rows, returns, drafts, auction shipments and dates outside the year do not count.
    sold(SalesType.DIRECT, done, DATE, variety, "3", 1, 0);
    sold(SalesType.DIRECT, done, DATE, variety, "3", 7, 90_000);
    sold(SalesType.DIRECT, SalesSlip.STATUS_DRAFT, DATE, variety, "3", 5, 90_000);
    sold(
        SalesType.AUCTION,
        SalesSlip.STATUS_AUCTION_SHIPMENT_COMPLETED,
        DATE,
        variety,
        "3",
        5,
        90_000);
    sold(SalesType.DIRECT, done, DATE.minusYears(1), variety, "3", 5, 90_000);
    sold(SalesType.DIRECT, done, DATE.plusDays(1), variety, "3", 5, 90_000);

    // Migrated returns are stored as negative rows, which the entity no longer accepts.
    assertThat(
            jdbc.update(
                "update sales_slip_items set quantity = -7, amount = -630000 where quantity = 7 and variety_id = ?",
                variety.getId()))
        .isEqualTo(1);

    assertThat(history.rangesInYearUntil(List.of(variety.getId()), DATE))
        .containsExactlyInAnyOrder(
            new PriceRange(variety.getId(), SalesSpecGrade.of("가격속", "3"), 7_000, 9_000, 2),
            new PriceRange(variety.getId(), SalesSpecGrade.UNSPECIFIED, 5_000, 5_000, 1));
    assertThat(history.rangesInYearUntil(List.of(), DATE)).isEmpty();
  }
}
