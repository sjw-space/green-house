package com.greenhouse.backend.sales.auction.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource.Document;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionRow;
import com.greenhouse.backend.sales.auction.domain.FaxSenderNumber;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class CollectedAuctionImportKeyTest {

  private static final Document DOCUMENT =
      new Document("doc", "doc/fax.tif", 1, Instant.EPOCH, JsonNodeFactory.instance.objectNode());
  private static final LocalDate AUCTION = LocalDate.of(2026, 6, 21);

  @Test
  void printedMarketsKeepTheirKeyAndUnprintedSheetsUseTheAuctionHouse() {
    assertThat(CollectedAuctionImportService.key(DOCUMENT, 1, 2, row("음성", "241-10"), 4))
        .isEqualTo("auction:2026-06-21:2:음성:241-10");
    assertThat(CollectedAuctionImportService.key(DOCUMENT, 1, 2, row(null, "A0221-01"), 3))
        .isEqualTo("auction:2026-06-21:h3:A0221-01");
    assertThat(CollectedAuctionImportService.key(DOCUMENT, 1, 2, row("음성", null), 4))
        .isEqualTo("source:doc:1:2");
  }

  @Test
  void senderNumbersKeepDigitsOnlyAndReadTheKoreanCountryCodeAsALeadingZero() {
    assertThat(FaxSenderNumber.normalize("0503-888-0000")).isEqualTo("05038880000");
    assertThat(FaxSenderNumber.normalize("+82 503-888-0000")).isEqualTo("05038880000");
    assertThat(FaxSenderNumber.normalize("+82 0503-888-0000")).isEqualTo("05038880000");
    assertThat(FaxSenderNumber.normalize("0082-503-888-0000")).isEqualTo("05038880000");
    assertThat(FaxSenderNumber.normalize("12-34")).isNull();
    assertThat(FaxSenderNumber.normalize(null)).isNull();
  }

  private static CollectedAuctionRow row(String market, String number) {
    return new CollectedAuctionRow(
        AUCTION, null, market, market, number, "미니퍼플", null, null, 2L, 1000L, 2000L, List.of(),
        List.of());
  }
}
