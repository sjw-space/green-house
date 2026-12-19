package com.greenhouse.backend.ai.slip.repository;

import java.time.LocalDateTime;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Compact AI reading results per document image hash. */
@Repository
public class SlipReadingRepository {

  private final JdbcClient jdbc;

  public SlipReadingRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  public void insert(String photoSha256, String requestId, LocalDateTime readAt, String result) {
    jdbc.sql(
            """
        INSERT INTO ai_slip_readings (photo_sha256, request_id, read_at, result)
        VALUES (:hash, :request, :readAt, CAST(:result AS jsonb))
        """)
        .param("hash", photoSha256)
        .param("request", requestId)
        .param("readAt", readAt)
        .param("result", result)
        .update();
  }

  public int deleteReadBefore(LocalDateTime cutoff) {
    return jdbc.sql("DELETE FROM ai_slip_readings WHERE read_at < :cutoff")
        .param("cutoff", cutoff)
        .update();
  }
}
