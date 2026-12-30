package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;

import com.greenhouse.backend.ai.slip.application.SlipConversationInput;
import com.greenhouse.backend.ai.slip.application.SlipConversationResult;
import com.greenhouse.backend.ai.slip.application.SlipExtractionResult;
import com.greenhouse.backend.ai.slip.application.SlipReadingRecorder;
import com.greenhouse.backend.sales.api.document.SalesType;
import java.util.List;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

@Tag("work-e2e")
class SlipReadingRecordPostgresE2ETest extends WorkE2ETestBase {
  @Autowired SlipReadingRecorder recorder;
  @Autowired JdbcTemplate jdbc;

  @Test
  void storesJsonbReadingsJoinableByPhotoHashAndDropsReadingsOlderThanAYear() {
    jdbc.update(
        "INSERT INTO ai_slip_readings (photo_sha256, request_id, read_at, result)"
            + " VALUES (repeat('a', 64), 'old', TIMESTAMP '2000-01-01 00:00', NULL)");
    byte[] image = {1, 2, 3};
    recorder.record(
        "r",
        new SlipConversationInput(
            List.of(new SlipConversationInput.Photo("p", "image/webp", image))),
        new SlipConversationResult(
            "s",
            "r",
            List.of(
                new SlipConversationResult.Photo(
                    "p",
                    new SlipExtractionResult(
                        "r",
                        SalesType.AUCTION,
                        null,
                        null,
                        7L,
                        null,
                        null,
                        List.of(
                            new SlipExtractionResult.Item(
                                "CA15", null, 80L, "CA15", null, "1대", null, null, null, 12, null,
                                null, null, null, null, List.of())),
                        List.of(),
                        90,
                        1024,
                        1,
                        List.of(),
                        List.of(),
                        List.of(),
                        List.of()),
                    null))));

    assertThat(jdbc.queryForObject("SELECT count(*) FROM ai_slip_readings", Long.class))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForMap(
                """
                SELECT photo_sha256, request_id, result ->> 'salesType' AS sales_type,
                       (result -> 'items' -> 0 ->> 'varietyId')::bigint AS variety
                  FROM ai_slip_readings
                """))
        .containsEntry(
            "photo_sha256", "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81")
        .containsEntry("request_id", "r")
        .containsEntry("sales_type", "AUCTION")
        .containsEntry("variety", 80L);
  }
}
