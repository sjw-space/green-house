package com.greenhouse.backend.ai.slip.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.greenhouse.backend.ai.slip.repository.SlipReadingRepository;
import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.sales.api.document.SalesType;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Keeps what the AI proposed for each photo so that saved slips can be compared with it. Drafts
 * live only in the browser, so this is the only record of the proposal. The key is the hash of the
 * document image, which is also the attached photo of the saved slip.
 *
 * <p>Only compact field values are stored, without images or review reason text, and rows older
 * than {@link #RETENTION} are deleted on each write.
 */
@Service
public class SlipReadingRecorder {
  static final Duration RETENTION = Duration.ofDays(365);
  private static final JsonMapper MAPPER =
      JsonMapper.builder()
          .defaultPropertyInclusion(
              JsonInclude.Value.construct(
                  JsonInclude.Include.NON_NULL, JsonInclude.Include.NON_NULL))
          .build();

  private final SlipReadingRepository readings;
  private final Clock clock;

  public SlipReadingRecorder(SlipReadingRepository readings, Clock clock) {
    this.readings = readings;
    this.clock = clock;
  }

  /** Records every photo of one reading request, including unreadable ones. */
  @Transactional
  public void record(String requestId, SlipConversationInput input, SlipConversationResult result) {
    var now = TimeConfig.utcNow(clock);
    readings.deleteReadBefore(now.minus(RETENTION));
    var images = new HashMap<String, byte[]>();
    for (var photo : input.photos()) images.put(photo.photoId(), photo.image());
    for (var photo : result.photos()) {
      byte[] image = images.get(photo.photoId());
      if (image == null) continue;
      readings.insert(sha256(image), requestId, now, snapshot(photo.result()));
    }
  }

  static String snapshot(SlipExtractionResult result) {
    if (result == null) return null;
    var items =
        result.items() == null
            ? List.<Snapshot.Item>of()
            : result.items().stream()
                .map(
                    item ->
                        new Snapshot.Item(
                            item.itemName(),
                            item.varietyId(),
                            item.spec(),
                            item.unit(),
                            item.boxes(),
                            item.looseQuantity(),
                            item.quantity(),
                            item.unitPrice(),
                            item.amount()))
                .toList();
    var reviews =
        result.reviewFields() == null
            ? List.<Snapshot.Review>of()
            : result.reviewFields().stream()
                .map(review -> new Snapshot.Review(review.field().name(), review.itemIndex()))
                .toList();
    try {
      return MAPPER.writeValueAsString(
          new Snapshot(
              result.salesType(),
              result.saleDate(),
              result.partnerId(),
              items,
              reviews,
              result.corrections() == null || result.corrections().isEmpty()
                  ? null
                  : result.corrections().stream()
                      .map(
                          c ->
                              new Snapshot.Correction(
                                  c.field().name(), c.itemIndex(), c.rawValue(), c.rule().name()))
                      .toList(),
              result.warnings() == null ? 0 : result.warnings().size(),
              result.confidence()));
    } catch (JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }

  static String sha256(byte[] bytes) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  record Snapshot(
      SalesType salesType,
      String saleDate,
      Long partnerId,
      List<Item> items,
      List<Review> reviews,
      List<Correction> corrections,
      int warnings,
      Integer confidence) {
    record Item(
        String itemName,
        Long varietyId,
        String spec,
        Integer unit,
        Integer boxes,
        Integer looseQuantity,
        Integer quantity,
        Integer unitPrice,
        Long amount) {}

    record Review(String field, Integer itemIndex) {}

    /** Lets a later replay separate the reading from the server rules of that time. */
    record Correction(String field, Integer itemIndex, String rawValue, String rule) {}
  }
}
