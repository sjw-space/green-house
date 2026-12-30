package com.greenhouse.backend.ai.slip.application.replay;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.greenhouse.backend.ai.slip.application.SlipModelResult;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/**
 * Input of a slip reading replay. Truth, readings and the search catalog are separate files, so the
 * same truth can score recorded readings and later re-readings of the photos.
 */
public record SlipReplayData(Truth truth, Readings readings, Catalog catalog) {
  static final JsonMapper MAPPER =
      JsonMapper.builder().enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();

  public record Truth(List<Slip> slips) {}

  /**
   * @param cells notes on cells that need one: confirmed by the user, or scored separately
   * @param bundles rows sharing one printed quantity, unit price or amount
   */
  public record Slip(
      String id,
      String salesType,
      String saleDate,
      Long partnerId,
      List<Item> items,
      List<CellNote> cells,
      List<Bundle> bundles) {}

  public record Item(
      String itemName,
      Long varietyId,
      String spec,
      Integer unit,
      Integer boxes,
      Integer quantity,
      Integer unitPrice,
      Long amount) {}

  /** Cells without a note use the saved value as a stand-in for the truth. */
  public enum Basis {
    SAVED,
    USER_CONFIRMED
  }

  /**
   * @param item row index from 0, or null for slip fields
   * @param category why the cell is scored apart from ordinary reading, or null
   * @param saved the value registered at the time, when the basis is USER_CONFIRMED
   */
  public record CellNote(
      Integer item, SlipReplayField field, Basis basis, Object saved, String category) {}

  public record Bundle(List<Integer> items, Integer quantity, Integer unitPrice, Long amount) {}

  public enum Mode {
    /** Stored model answers. Measures server rules only. */
    RECORDED,
    /** New model answers for the same photos. Measures reading and rules together. */
    REREAD
  }

  public record Readings(Mode mode, String label, List<Reading> readings) {}

  public enum Stage {
    MODEL,
    SERVER
  }

  /**
   * @param stage whether the stored answer had already passed the server rules of its time
   * @param rows reading row for each truth row; null entries are rows the model missed. When the
   *     whole list is null rows are paired in order
   */
  public record Reading(
      String slipId,
      Stage stage,
      List<Integer> rows,
      List<ExcludedRow> excludedRows,
      SlipModelResult result) {}

  public record ExcludedRow(int row, String reason) {}

  /**
   * @param prices past direct sales for the price check, or null to replay without it
   */
  public record Catalog(List<Variety> varieties, List<Partner> partners, List<Price> prices) {}

  /** One sold row. Only rows dated before a slip are compared with it. */
  public record Price(Long varietyId, String genus, String spec, String date, int unitPrice) {}

  public record Partner(
      Long id, String name, String alias, PartnerType partnerType, boolean active) {}

  public record Variety(Long id, String name, String alias, String genus, boolean active) {}

  public static SlipReplayData load(Path truth, Path readings, Path catalog) throws IOException {
    return new SlipReplayData(
        MAPPER.readValue(Files.readAllBytes(truth), Truth.class),
        MAPPER.readValue(Files.readAllBytes(readings), Readings.class),
        MAPPER.readValue(Files.readAllBytes(catalog), Catalog.class));
  }

  /** Reads one file holding all three parts, as used by the repository fixture. */
  public static SlipReplayData load(InputStream fixture) throws IOException {
    return MAPPER.readValue(fixture, SlipReplayData.class);
  }
}
