package com.greenhouse.backend.ai.slip.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.greenhouse.backend.ai.slip.repository.SlipReadingRepository;
import com.greenhouse.backend.sales.api.document.SalesType;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

class SlipReadingRecorderTest {
  private final SlipReadingRepository repository = mock(SlipReadingRepository.class);
  private final Instant now = Instant.parse("2026-12-17T03:00:00Z");
  private final SlipReadingRecorder recorder =
      new SlipReadingRecorder(repository, Clock.fixed(now, ZoneOffset.UTC));

  @Test
  void keysEachPhotoByItsImageHashAndPrunesReadingsOlderThanAYear() {
    byte[] first = {1, 2, 3};
    byte[] second = {4, 5};
    var input =
        new SlipConversationInput(
            List.of(
                new SlipConversationInput.Photo("a", "image/webp", first),
                new SlipConversationInput.Photo("b", "image/webp", second)));
    var result =
        new SlipConversationResult(
            "s",
            "r",
            List.of(
                new SlipConversationResult.Photo("b", null, "AI_PHOTO_UNREADABLE"),
                new SlipConversationResult.Photo("a", extraction(), null)));

    recorder.record("r", input, result);

    var readAt = LocalDateTime.of(2026, 12, 17, 3, 0);
    var order = inOrder(repository);
    order.verify(repository).deleteReadBefore(LocalDateTime.of(2025, 12, 17, 3, 0));
    order
        .verify(repository)
        .insert(eq(SlipReadingRecorder.sha256(second)), eq("r"), eq(readAt), isNull());
    order
        .verify(repository)
        .insert(
            eq("039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81"),
            eq("r"),
            eq(readAt),
            anyString());
  }

  @Test
  void snapshotKeepsComparableValuesWithoutFreeText() {
    String json = SlipReadingRecorder.snapshot(extraction());
    assertThat(json)
        .isEqualTo(
            "{\"salesType\":\"DIRECT\",\"saleDate\":\"2026-06-10\",\"partnerId\":24,"
                + "\"items\":[{\"itemName\":\"홍조\",\"varietyId\":9,\"spec\":\"〃\",\"boxes\":1,"
                + "\"quantity\":15,\"unitPrice\":6000,\"amount\":90000}],"
                + "\"reviews\":[{\"field\":\"SALE_DATE\"}],\"warnings\":1,\"confidence\":82}");
    assertThat(json).doesNotContain("월 확인", "거래처 메모", "예원");
  }

  private static SlipExtractionResult extraction() {
    return new SlipExtractionResult(
        "r",
        SalesType.DIRECT,
        "2026-06-10",
        "예원",
        24L,
        "예원",
        "거래처 메모",
        List.of(
            new SlipExtractionResult.Item(
                "홍조", null, 9L, "홍조", null, "〃", null, 1, null, 15, 6000, 90000L, 90000L, "메모",
                null, List.of())),
        List.of("월 확인"),
        82,
        1024,
        1,
        List.of(
            new SlipFieldReview(
                SlipFieldReview.Field.SALE_DATE, null, "월 확인", SlipFieldReview.Cause.UNCLEAR)),
        List.of(),
        List.of(),
        List.of());
  }
}
