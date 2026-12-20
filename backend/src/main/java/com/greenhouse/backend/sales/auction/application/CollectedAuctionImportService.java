package com.greenhouse.backend.sales.auction.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource.Document;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionNormalization;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionRow;
import com.greenhouse.backend.sales.auction.domain.FaxSenderNumber;
import com.greenhouse.backend.sales.auction.repository.AuctionHouseFaxSenderRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.Source;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.StreamSupport;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CollectedAuctionImportService {

  private final CollectedAuctionResultRepository repository;
  private final AuctionHouseFaxSenderRepository senders;
  private final AuctionNotifications notifications;

  /**
   * Stores the rows of one OCR document under the auction house that sent the fax.
   *
   * <p>The house comes from the registered sender fax number, or for documents read before the
   * number was published, from earlier observations of the same document. A document with neither
   * is not stored and returns {@code false}; the import job reads every document again on its next
   * pass, so it is stored once its number is registered.
   */
  @Transactional
  public boolean store(Document document) {
    JsonNode payload = document.payload();
    var house = auctionHouse(document);
    if (house.isEmpty()) return false;
    long auctionHouseId = house.get();
    var rows = FaxOcrRows.project(payload);
    boolean structured = payload.path("schemaVersion").asInt() == 3;
    String marketOriginal = text(payload, "market");
    String market = CollectedAuctionNormalization.market(marketOriginal);
    LocalDate auctionDate = date(payload, "auctionDate");
    LocalDate shipmentDate = date(payload, "shipmentDate");
    int created = 0;
    for (var sourceRow : rows) {
      int page = sourceRow.path("page").asInt();
      int position = sourceRow.path("row").asInt();
      if (page < 1 || position < 1) continue;

      if (!sourceRow.isObject()) continue;
      var checks = new ArrayList<>(strings(sourceRow, "checks"));
      if (sourceRow.path("memoNeedsReview").asBoolean()) checks.add("memo_unconfirmed");
      if (sourceRow.path("itemNameCorrection").isObject())
        checks.add("item_name_correction_unconfirmed");
      String auctionNumber = cleaned(text(sourceRow, "auctionNumber"));
      var row =
          new CollectedAuctionRow(
              auctionDate,
              structured || date(sourceRow, "shipmentDate") != null
                  ? date(sourceRow, "shipmentDate")
                  : shipmentDate,
              market,
              marketOriginal,
              auctionNumber,
              text(sourceRow, "itemName"),
              text(sourceRow, "grade"),
              text(sourceRow, "memo"),
              number(sourceRow, "quantity"),
              number(sourceRow, "unitPrice"),
              number(sourceRow, "saleAmount"),
              strings(sourceRow, "reviewFields"),
              List.copyOf(checks));
      if (repository.importRow(
          key(document, page, position, row, auctionHouseId),
          new Source(
              document.id(),
              document.path(),
              document.version(),
              page,
              position,
              document.finishedAt()),
          auctionHouseId,
          row,
          sourceRow)) created++;
    }
    notifications.resultsArrived(auctionHouseId, auctionDate, created);
    return true;
  }

  /**
   * Notifies once per document that its auction house could not be determined. The import job keeps
   * retrying the document; the notification stays as a record after it is stored.
   */
  @Transactional
  public void notifyHeld(Document document) {
    notifications.faxResultHeld(document.id());
  }

  private Optional<Long> auctionHouse(Document document) {
    String sender = FaxSenderNumber.normalize(text(document.payload(), "senderFaxNumber"));
    var registered = sender == null ? Optional.<Long>empty() : senders.houseOf(sender);
    return registered.isPresent() ? registered : repository.documentHouse(document.id());
  }

  /**
   * A printed market keeps the key results have always had. Sheets without one (e.g. 양재) are keyed
   * by the auction house the fax came from.
   */
  static String key(
      Document document, int page, int position, CollectedAuctionRow row, long auctionHouseId) {
    if (!row.hasBusinessIdentity()) return "source:" + document.id() + ":" + page + ":" + position;
    String market = row.market();
    return market == null
        ? "auction:" + row.auctionDate() + ":h" + auctionHouseId + ":" + row.auctionNumber()
        : "auction:"
            + row.auctionDate()
            + ":"
            + market.length()
            + ":"
            + market
            + ":"
            + row.auctionNumber();
  }

  private static String cleaned(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }

  private static String text(JsonNode node, String key) {
    var value = node.path(key);
    return value.isTextual() ? value.asText() : null;
  }

  private static Long number(JsonNode node, String key) {
    var value = node.path(key);
    return value.isIntegralNumber() && value.canConvertToLong() ? value.longValue() : null;
  }

  private static List<String> strings(JsonNode node, String key) {
    return StreamSupport.stream(node.path(key).spliterator(), false)
        .filter(JsonNode::isTextual)
        .map(JsonNode::asText)
        .toList();
  }

  private static LocalDate date(JsonNode node, String key) {
    String value = text(node, key);
    if (value == null) return null;
    try {
      return LocalDate.parse(value);
    } catch (DateTimeParseException ignored) {
      return null;
    }
  }
}
