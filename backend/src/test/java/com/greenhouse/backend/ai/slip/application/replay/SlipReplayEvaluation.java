package com.greenhouse.backend.ai.slip.application.replay;

import com.greenhouse.backend.ai.slip.application.SlipExtractionResult;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview;
import com.greenhouse.backend.ai.slip.application.SlipModelResult;
import com.greenhouse.backend.ai.slip.application.SlipReplayExecutor;
import com.greenhouse.backend.ai.slip.application.replay.SlipReplayData.*;
import com.greenhouse.backend.common.search.NameIndex;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi.PriceRange;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * Cell by cell comparison of a reading and of the server output with the truth. Cells that belong
 * to a category are never dropped: they are reported under their category and in the overall score.
 */
public record SlipReplayEvaluation(
    List<Cell> cells, List<BundleCheck> bundles, List<Unlinked> unlinked) {
  /** Text compared without spaces, as in the baseline analysis. */
  public record Cell(
      String slipId,
      Integer item,
      SlipReplayField field,
      Object reading,
      Object output,
      Object truth,
      Object saved,
      Basis basis,
      String category,
      boolean reviewed) {
    public boolean readingMatches() {
      return Objects.equals(reading, truth);
    }

    public boolean outputMatches() {
      return Objects.equals(output, truth);
    }
  }

  /**
   * @param divided every row has the quantity the user registered
   * @param totalKept the rows add up to the printed quantity
   * @param reviewed every row keeps a quantity review mark
   */
  public record BundleCheck(String slipId, boolean divided, boolean totalKept, boolean reviewed) {}

  /**
   * A row left without a variety.
   *
   * @param rank place of the right variety among the offered candidates from 1, or 0
   */
  public record Unlinked(String slipId, int item, String written, int offered, int rank) {}

  public record Score(int matched, int total) {
    @Override
    public String toString() {
      return total == 0 ? "-" : "%d/%d (%.1f%%)".formatted(matched, total, 100.0 * matched / total);
    }
  }

  public static SlipReplayEvaluation of(SlipReplayData data) {
    var readings =
        data.readings().readings().stream()
            .collect(Collectors.toMap(Reading::slipId, Function.identity()));
    var cells = new ArrayList<Cell>();
    var bundles = new ArrayList<BundleCheck>();
    var unlinked = new ArrayList<Unlinked>();
    try (var executor = executor(data.catalog())) {
      for (var slip : data.truth().slips()) {
        var reading = readings.remove(slip.id());
        // A slip without a reading is a failed reading, not a slip to leave out.
        var model = reading == null ? null : reading.result();
        var output = model == null ? null : executor.run(model);
        compare(slip, reading, model, output, cells, bundles, unlinked);
      }
    }
    if (!readings.isEmpty())
      throw new IllegalArgumentException("Readings without a truth slip: " + readings.keySet());
    return new SlipReplayEvaluation(
        List.copyOf(cells), List.copyOf(bundles), List.copyOf(unlinked));
  }

  private static SlipReplayExecutor executor(Catalog catalog) {
    var varietyNames = new HashMap<Long, String>();
    var varieties =
        catalog.varieties().stream()
            .map(
                v -> {
                  varietyNames.put(v.id(), v.name());
                  return new NameIndex.Entry<>(
                      new VarietySearchApi.Option(v.id(), v.name(), v.genus(), v.active()),
                      v.name(),
                      v.alias() == null ? List.<String>of() : List.of(v.alias().split(",")));
                })
            .toList();
    var partnerNames = new HashMap<Long, String>();
    var partners =
        catalog.partners().stream()
            .filter(SlipReplayData.Partner::active)
            .map(
                p -> {
                  partnerNames.put(p.id(), p.name());
                  return new NameIndex.Entry<>(
                      new BusinessPartnerQueryApi.Option(
                          p.id(), p.name(), p.partnerType(), p.active()),
                      p.name(),
                      p.alias() == null ? List.<String>of() : List.of(p.alias().split(",")));
                })
            .toList();
    return new SlipReplayExecutor(
        new NameIndex<>(varieties),
        new NameIndex<>(partners),
        varietyNames,
        partnerNames,
        (varietyIds, asOf) -> priceRanges(catalog.prices(), varietyIds, asOf));
  }

  private static List<PriceRange> priceRanges(
      List<SlipReplayData.Price> prices, Collection<Long> varietyIds, LocalDate asOf) {
    // Without a date there is no telling which rows came before the slip.
    if (prices == null || asOf == null) return List.of();
    var ranges = new LinkedHashMap<List<Object>, PriceRange>();
    for (var price : prices) {
      var date = LocalDate.parse(price.date());
      if (!varietyIds.contains(price.varietyId())
          || !date.isBefore(asOf)
          || !date.isAfter(asOf.minusYears(1))) continue;
      var spec = SalesSpecGrade.of(price.genus(), price.spec());
      ranges.merge(
          List.of(price.varietyId(), spec),
          new PriceRange(price.varietyId(), spec, price.unitPrice(), price.unitPrice(), 1),
          PriceRange::merge);
    }
    return List.copyOf(ranges.values());
  }

  private static void compare(
      Slip slip,
      Reading reading,
      SlipModelResult model,
      SlipExtractionResult output,
      List<Cell> cells,
      List<BundleCheck> bundles,
      List<Unlinked> unlinked) {
    var notes = new HashMap<String, CellNote>();
    for (var note : slip.cells())
      if (notes.put(note.item() + ":" + note.field(), note) != null)
        throw new IllegalArgumentException("Duplicate cell note in slip " + slip.id());
    var reviews =
        output == null
            ? Set.<String>of()
            : output.reviewFields().stream()
                .map(r -> r.itemIndex() + ":" + r.field())
                .collect(Collectors.toSet());
    var add =
        new Object() {
          void cell(
              Integer item, Integer row, SlipReplayField field, Object read, Object out, Object t) {
            var note = notes.remove(item + ":" + field);
            boolean confirmed = note != null && note.basis() == Basis.USER_CONFIRMED;
            Object truth = text(t);
            // Empty in all three places says nothing about reading quality.
            if (read == null && out == null && truth == null) return;
            cells.add(
                new Cell(
                    slip.id(),
                    item,
                    field,
                    text(read),
                    text(out),
                    truth,
                    confirmed ? text(note.saved()) : truth,
                    confirmed ? Basis.USER_CONFIRMED : Basis.SAVED,
                    note == null ? null : note.category(),
                    field.review != null && reviews.contains(row + ":" + field.review)));
          }
        };
    add.cell(
        null,
        null,
        SlipReplayField.SALES_TYPE,
        model == null ? null : model.salesType(),
        output == null || output.salesType() == null ? null : output.salesType().name(),
        slip.salesType());
    add.cell(
        null,
        null,
        SlipReplayField.SALE_DATE,
        model == null ? null : model.saleDate(),
        output == null ? null : output.saleDate(),
        slip.saleDate());
    add.cell(
        null,
        null,
        SlipReplayField.PARTNER,
        model == null ? null : model.partnerId(),
        output == null ? null : output.partnerId(),
        slip.partnerId());
    add.cell(
        null,
        null,
        SlipReplayField.ITEM_COUNT,
        model == null ? null : model.items().size(),
        output == null ? null : output.items().size(),
        slip.items().size());
    var rows = rows(slip, reading, model);
    for (int i = 0; i < slip.items().size(); i++) {
      Integer row = rows.get(i);
      var truth = slip.items().get(i);
      var read = row == null ? null : item(model.items().get(row));
      var out = row == null ? null : item(output.items().get(row));
      for (var field : ITEM_FIELDS.entrySet()) {
        var value = field.getValue();
        add.cell(
            i,
            row,
            field.getKey(),
            read == null ? null : value.apply(read),
            out == null ? null : value.apply(out),
            value.apply(truth));
      }
    }
    for (int i = 0; i < rows.size(); i++) {
      if (rows.get(i) == null) continue;
      var item = output.items().get(rows.get(i));
      if (item.varietyId() != null) continue;
      var offered = item.varietyCandidates().stream().map(c -> c.id()).toList();
      unlinked.add(
          new Unlinked(
              slip.id(),
              i,
              item.rawItemName(),
              offered.size(),
              offered.indexOf(slip.items().get(i).varietyId()) + 1));
    }
    // A note naming a cell that does not exist would silently change the score.
    if (notes.values().stream().anyMatch(note -> note.category() != null))
      throw new IllegalArgumentException("Unused cell notes in slip " + slip.id() + ": " + notes);
    for (var bundle : slip.bundles()) {
      var quantities = new ArrayList<Integer>();
      boolean reviewed = true;
      for (int i : bundle.items()) {
        Integer row = rows.get(i);
        quantities.add(row == null ? null : output.items().get(row).quantity());
        reviewed &= reviews.contains(row + ":" + SlipFieldReview.Field.QUANTITY);
      }
      bundles.add(
          new BundleCheck(
              slip.id(),
              quantities.equals(
                  bundle.items().stream().map(i -> slip.items().get(i).quantity()).toList()),
              quantities.stream().filter(Objects::nonNull).mapToInt(q -> q).sum()
                  == bundle.quantity(),
              reviewed));
    }
  }

  private static List<Integer> rows(Slip slip, Reading reading, SlipModelResult model) {
    int expected = slip.items().size();
    if (model == null) return Collections.nCopies(expected, null);
    if (reading.rows() != null) {
      if (reading.rows().size() != expected)
        throw new IllegalArgumentException("Row pairing does not cover slip " + slip.id());
      return reading.rows();
    }
    int read = model.items().size();
    return IntStream.range(0, expected).mapToObj(i -> i < read ? i : null).toList();
  }

  private static final Map<SlipReplayField, Function<Item, Object>> ITEM_FIELDS =
      new EnumMap<>(
          Map.of(
              SlipReplayField.ITEM_NAME, Item::itemName,
              SlipReplayField.VARIETY, Item::varietyId,
              SlipReplayField.SPEC, Item::spec,
              SlipReplayField.UNIT, Item::unit,
              SlipReplayField.BOXES, Item::boxes,
              SlipReplayField.QUANTITY, Item::quantity,
              SlipReplayField.UNIT_PRICE, Item::unitPrice,
              SlipReplayField.AMOUNT, Item::amount));

  private static Item item(SlipModelResult.Item i) {
    return new Item(
        i.itemName(),
        i.varietyId(),
        i.spec(),
        i.unit(),
        i.boxes(),
        i.quantity(),
        i.unitPrice(),
        i.amount());
  }

  private static Item item(SlipExtractionResult.Item i) {
    return new Item(
        i.itemName(),
        i.varietyId(),
        i.spec(),
        i.unit(),
        i.boxes(),
        i.quantity(),
        i.unitPrice(),
        // The entry screen shows the calculated amount when none was written.
        i.amount() != null ? i.amount() : i.calculatedAmount());
  }

  private static Object text(Object value) {
    if (value instanceof String s) return s.replace(" ", "");
    return value instanceof Number n ? (Object) n.longValue() : value;
  }

  public List<Cell> general() {
    return cells.stream().filter(c -> c.category() == null).toList();
  }

  public static Score fields(List<Cell> cells, Predicate<Cell> matches) {
    return new Score((int) cells.stream().filter(matches).count(), cells.size());
  }

  public static Score slips(List<Cell> cells, Predicate<Cell> matches) {
    return groups(cells, matches, Cell::slipId);
  }

  public static Score items(List<Cell> cells, Predicate<Cell> matches) {
    return groups(
        cells.stream().filter(c -> c.item() != null).toList(),
        matches,
        c -> c.slipId() + ":" + c.item());
  }

  /** Rows whose quantity and unit price are both right. Rows with either in a category are out. */
  public static Score quantityAndPrice(List<Cell> cells, Predicate<Cell> matches) {
    var pairs =
        cells.stream()
            .filter(
                c ->
                    c.field() == SlipReplayField.QUANTITY
                        || c.field() == SlipReplayField.UNIT_PRICE)
            .collect(Collectors.groupingBy(c -> c.slipId() + ":" + c.item()));
    pairs.values().removeIf(pair -> pair.size() != 2);
    return new Score(
        (int) pairs.values().stream().filter(p -> p.stream().allMatch(matches)).count(),
        pairs.size());
  }

  private static Score groups(
      List<Cell> cells, Predicate<Cell> matches, Function<Cell, String> key) {
    var all =
        cells.stream()
            .collect(
                Collectors.groupingBy(
                    key, Collectors.reducing(true, matches::test, Boolean::logicalAnd)));
    return new Score((int) all.values().stream().filter(ok -> ok).count(), all.size());
  }
}
