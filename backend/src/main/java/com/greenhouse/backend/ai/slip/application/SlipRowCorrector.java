package com.greenhouse.backend.ai.slip.application;

import static com.greenhouse.backend.ai.slip.application.SlipFieldReview.Field.*;

import com.greenhouse.backend.ai.slip.application.SlipCorrection.Rule;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Cause;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Field;
import com.greenhouse.backend.sales.api.document.SalesType;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.regex.Pattern;

/**
 * Turns what was written on a slip into entry values, using only rules whose answer follows from
 * the reading. A written value is never replaced by a calculation; only blanks are filled. Every
 * change is recorded with its basis so the original reading stays visible.
 */
final class SlipRowCorrector {
  private static final Pattern DITTO = Pattern.compile("^[〃″〞”\"]+(.*)$");
  private static final Pattern INCH = Pattern.compile("(?<=\\d)\\s*(?:″|〞|”|“|''|’’)");
  private static final Pattern BOX_COUNT = Pattern.compile("^(\\d{1,4})\\s*판$");

  private final SalesType type;
  private final SlipReviews reviews;
  private final List<SlipCorrection> corrections = new ArrayList<>();
  private final List<SlipExtractionResult.SharedQuantity> sharedQuantities = new ArrayList<>();
  private final List<Row> rows = new ArrayList<>();

  /** One item while it is being corrected. */
  static final class Row {
    final int index;
    final SlipModelResult.Item read;
    String itemName;
    String genus;
    Long varietyId;
    String spec;

    /** Traits read in the grade cell that go to the memo. */
    List<String> traits = List.of();

    Integer unit;
    Integer boxes;
    Integer quantity;
    Integer unitPrice;
    boolean shared;

    private Row(int index, SlipModelResult.Item read) {
      this.index = index;
      this.read = read;
      itemName = read.itemName();
      genus = read.genus();
      varietyId = read.varietyId();
      spec = read.spec();
      unit = read.unit();
      boxes = read.boxes();
      quantity = read.quantity();
      unitPrice = read.unitPrice();
    }

    boolean cancelled() {
      return read.mark() == SlipModelResult.Mark.CANCELLED;
    }

    int loose() {
      return read.looseQuantity() == null ? 0 : read.looseQuantity();
    }

    /** Pieces in the written boxes plus the written loose pieces. */
    private Long packed() {
      return unit == null || boxes == null ? null : (long) unit * boxes + loose();
    }

    private String packing() {
      return unit + " × " + boxes + (loose() == 0 ? "" : " + 낱개 " + loose());
    }
  }

  SlipRowCorrector(SalesType type, SlipReviews reviews) {
    this.type = type;
    this.reviews = reviews;
  }

  List<Row> correct(SlipModelResult result) {
    for (var item : result.items()) {
      var row = new Row(rows.size(), item);
      var above = rows.isEmpty() ? null : rows.getLast();
      rows.add(row);
      separateGradeCell(row);
      resolveDitto(row, above);
    }
    // A ditto mark repeats what the row above says, so notation is unified only after copying it.
    rows.forEach(this::unifyGrade);
    result.bundles().forEach(this::allocate);
    for (var row : rows) {
      if (row.cancelled()) {
        reviews.add(ITEM, row.index, Cause.INCLUSION, "취소 표시된 품목·포함 여부 확인 필요");
        continue;
      }
      if (!row.shared) fillBlanks(row);
      check(row);
    }
    return rows;
  }

  List<SlipCorrection> corrections() {
    return List.copyOf(corrections);
  }

  List<SlipExtractionResult.SharedQuantity> sharedQuantities() {
    return List.copyOf(sharedQuantities);
  }

  private void separateGradeCell(Row row) {
    if (row.spec == null) return;
    String inches = INCH.matcher(row.spec).replaceAll("\"");
    if (!inches.equals(row.spec)) {
      corrected(row, GRADE, row.spec, Rule.NOTATION, "인치 표기 통일");
      row.spec = inches;
    }
    // "2판" counts boxes even when it is written in the grade column; "2대" is a grade.
    var boxCount = BOX_COUNT.matcher(row.spec.strip());
    if (!boxCount.matches()) return;
    int written = Integer.parseInt(boxCount.group(1));
    if (written == 0 || (row.boxes != null && row.boxes != written)) {
      reviews.add(GRADE, row.index, Cause.MISMATCH, "규격 칸의 판 수와 상자 수 불일치");
      return;
    }
    corrected(row, GRADE, row.spec, Rule.NOTATION, "규격 칸의 판 수를 상자 수로 옮김");
    if (row.boxes == null) corrected(row, BOXES, null, Rule.NOTATION, row.spec.strip());
    row.spec = null;
    row.boxes = written;
  }

  private void unifyGrade(Row row) {
    if (row.spec == null) return;
    var unified = SlipSpecNotation.of(row.spec);
    row.traits = unified.notes();
    if (Objects.equals(unified.spec(), row.spec)) return;
    String basis = "규격 표기 통일";
    if (!row.traits.isEmpty()) basis = "규격 칸의 특성을 메모로 옮김";
    else if (unified.spec() == null) basis = "규격 없음 표시";
    corrected(row, GRADE, row.spec, Rule.NOTATION, basis);
    row.spec = unified.spec();
  }

  private void resolveDitto(Row row, Row above) {
    // A struck-out row may or may not be what the mark points at, so it is never skipped or used.
    var source = above == null || above.cancelled() ? null : above;
    if (isDitto(row.itemName)) {
      if (source == null || source.itemName == null) {
        unresolved(row, ITEM_NAME);
        row.itemName = null;
      } else {
        corrected(row, ITEM_NAME, row.itemName, Rule.DITTO, rowLabel(source));
        row.itemName = source.itemName;
        row.genus = source.genus;
        row.varietyId = source.varietyId;
      }
    }
    var spec = row.spec == null ? null : DITTO.matcher(row.spec.strip());
    if (spec != null && spec.matches()) {
      if (source == null || source.spec == null) {
        unresolved(row, GRADE);
        // Text beside the mark was written on this row, so keep it for the user to complete.
        if (spec.group(1).isBlank()) row.spec = null;
      } else {
        String suffix = spec.group(1).strip();
        corrected(row, GRADE, row.spec, Rule.DITTO, rowLabel(source));
        row.spec = source.spec.endsWith(suffix) ? source.spec : source.spec + suffix;
      }
    }
    if (row.unit == null && row.read.dittoFields().contains(UNIT)) {
      if (source == null || source.unit == null) unresolved(row, UNIT);
      else {
        corrected(row, UNIT, null, Rule.DITTO, rowLabel(source));
        row.unit = source.unit;
      }
    }
    if (row.unitPrice == null && row.read.dittoFields().contains(UNIT_PRICE)) {
      if (source == null || source.unitPrice == null) unresolved(row, UNIT_PRICE);
      else {
        corrected(row, UNIT_PRICE, null, Rule.DITTO, rowLabel(source));
        row.unitPrice = source.unitPrice;
      }
    }
    // Counts and amounts differ between rows too often to copy; arithmetic may still settle them.
    for (var field : List.of(BOXES, QUANTITY, AMOUNT))
      if (row.read.dittoFields().contains(field))
        reviews.add(field, row.index, Cause.DITTO, "반복 기호·값 확인 필요");
  }

  private static boolean isDitto(String text) {
    if (text == null) return false;
    var match = DITTO.matcher(text.strip());
    return match.matches() && match.group(1).isBlank();
  }

  private void unresolved(Row row, Field field) {
    reviews.add(field, row.index, Cause.DITTO, "반복 기호가 가리키는 위쪽 값 확인 필요");
  }

  /** Splits a shared quantity: written shares first, then the rest evenly, remainder to the end. */
  private void allocate(SlipModelResult.Bundle bundle) {
    var indexes = bundle.itemIndexes();
    if (indexes.stream().anyMatch(i -> i >= rows.size())) return;
    var members = indexes.stream().distinct().sorted().map(rows::get).toList();
    if (members.size() < 2) return;
    boolean usable = members.stream().noneMatch(row -> row.shared || row.cancelled());
    members.forEach(row -> row.shared = true);
    if (!usable) {
      members.forEach(row -> shared(row, "공통 계산 범위 확인 필요"));
      return;
    }
    Integer price = bundle.unitPrice();
    Integer total = bundle.quantity();
    if (type == SalesType.DIRECT && bundle.amount() != null) {
      if (total == null) total = exactQuotient(bundle.amount(), price);
      else if (price == null) price = exactQuotient(bundle.amount(), total);
    }
    long written =
        members.stream().map(row -> row.quantity).filter(Objects::nonNull).mapToLong(q -> q).sum();
    var open = members.stream().filter(row -> row.quantity == null).toList();
    if (total == null) {
      members.forEach(row -> shared(row, "공통 수량 확인 필요"));
    } else {
      sharedQuantities.add(
          new SlipExtractionResult.SharedQuantity(
              members.stream().map(row -> row.index).toList(), total));
      long rest = total - written;
      boolean fits = open.isEmpty() ? rest == 0 : rest >= open.size();
      String reason;
      if (!fits) reason = "품종별 수량 합과 공통 수량 " + total + "개 불일치";
      else if (open.isEmpty()) reason = "공통 수량 " + total + "개의 품종별 배분 확인 필요";
      else if (written == 0) reason = "공통 수량 " + total + "개를 균등 배분";
      else reason = "공통 수량 " + total + "개 중 " + written + "개 명시·남은 " + rest + "개 균등 배분";
      if (fits && !open.isEmpty()) {
        int share = (int) (rest / open.size());
        int extra = (int) (rest % open.size());
        for (int i = 0; i < open.size(); i++) {
          var row = open.get(i);
          row.quantity = share + (i >= open.size() - extra ? 1 : 0);
          corrected(row, QUANTITY, null, Rule.SHARED, reason);
        }
      }
      members.forEach(row -> shared(row, reason));
    }
    if (type != SalesType.DIRECT) return;
    if (price != null)
      for (var row : members) {
        if (row.unitPrice == null) {
          row.unitPrice = price;
          corrected(row, UNIT_PRICE, null, Rule.SHARED, "공통 단가");
        } else if (!row.unitPrice.equals(price))
          reviews.add(UNIT_PRICE, row.index, Cause.MISMATCH, "품목 단가와 공통 단가 불일치");
      }
    if (bundle.amount() != null
        && bundle.quantity() != null
        && bundle.unitPrice() != null
        && (long) bundle.quantity() * bundle.unitPrice() != bundle.amount())
      members.forEach(
          row -> reviews.add(AMOUNT, row.index, Cause.MISMATCH, "공통 수량 × 단가와 사진 금액 불일치"));
  }

  private void shared(Row row, String reason) {
    reviews.add(QUANTITY, row.index, Cause.SHARED, reason);
  }

  private void fillBlanks(Row row) {
    boolean direct = type == SalesType.DIRECT;
    Long amount = direct ? row.read.amount() : null;
    if (row.read.mark() == SlipModelResult.Mark.SERVICE && direct && row.unitPrice == null) {
      if (amount == null || amount == 0) {
        row.unitPrice = 0;
        filled(row, UNIT_PRICE, "서비스 표기", false);
      }
    }
    if (direct && row.quantity == null && row.unitPrice == null && row.packed() == null) {
      if (amount != null) reviews.add(ITEM, row.index, Cause.INCLUSION, "금액만 적힌 품목·포함 여부 확인 필요");
    }
    if (row.quantity == null) {
      Long packed = row.packed();
      Integer priced = exactQuotient(amount, direct ? row.unitPrice : null);
      if (priced != null && priced < 1) priced = null;
      if (packed != null && (packed < 1 || packed > Integer.MAX_VALUE)) packed = null;
      if (packed != null && priced != null && packed != priced.longValue()) {
        reviews.add(
            QUANTITY,
            row.index,
            Cause.MISMATCH,
            "%s = %d, %d ÷ %d = %d 불일치"
                .formatted(row.packing(), packed, amount, row.unitPrice, priced));
      } else if (packed != null) {
        row.quantity = packed.intValue();
        filled(row, QUANTITY, row.packing() + " = " + packed, priced != null);
      } else if (priced != null) {
        row.quantity = priced;
        filled(row, QUANTITY, amount + " ÷ " + row.unitPrice + " = " + priced, false);
      }
    }
    if (direct && row.unitPrice == null && row.quantity != null && amount != null) {
      Integer price = exactQuotient(amount, row.quantity);
      if (price != null) {
        row.unitPrice = price;
        filled(row, UNIT_PRICE, amount + " ÷ " + row.quantity + " = " + price, false);
      }
    }
    // A blank unit or box cell is normal. Fill it only when the photo has something there that
    // could not be read or that repeats the row above.
    if (row.quantity == null) return;
    long inBoxes = (long) row.quantity - row.loose();
    if (row.unit == null && reviews.has(UNIT, row.index)) {
      Integer unit = exactQuotient(inBoxes, row.boxes);
      if (unit != null && unit > 0) {
        row.unit = unit;
        filled(row, UNIT, inBoxes + " ÷ " + row.boxes + " = " + unit, false);
      }
    }
    if (row.boxes == null && reviews.has(BOXES, row.index)) {
      Integer boxes = exactQuotient(inBoxes, row.unit);
      if (boxes != null && boxes > 0) {
        row.boxes = boxes;
        filled(row, BOXES, inBoxes + " ÷ " + row.unit + " = " + boxes, false);
      }
    }
  }

  /**
   * @param verified a second calculation gives the same value, so no extra confirmation is asked
   */
  private void filled(Row row, Field field, String basis, boolean verified) {
    corrected(row, field, null, Rule.CALCULATED, basis);
    if (!verified) reviews.add(field, row.index, Cause.CALCULATED, "계산값 · " + basis);
  }

  /** Each written calculation is checked on its own and only when all of its numbers are there. */
  private void check(Row row) {
    if (row.packed() != null
        && row.quantity != null
        && !row.shared
        && row.packed() != row.quantity.longValue()) {
      String reason = "단위 × 상자 수와 수량 불일치";
      for (var field : List.of(UNIT, BOXES, QUANTITY))
        reviews.add(field, row.index, Cause.MISMATCH, reason);
    }
    // Without a written unit the boxes should still hold the same number of pieces each.
    if (row.unit == null
        && row.boxes != null
        && row.boxes > 0
        && row.quantity != null
        && !row.shared
        && (row.quantity <= row.loose() || (row.quantity - row.loose()) % row.boxes != 0)) {
      String reason = "수량이 상자 수로 나누어떨어지지 않음";
      for (var field : List.of(BOXES, QUANTITY))
        reviews.add(field, row.index, Cause.MISMATCH, reason);
    }
    if (row.quantity != null
        && row.unitPrice != null
        && row.read.amount() != null
        && !row.shared
        && (long) row.quantity * row.unitPrice != row.read.amount()) {
      reviews.add(QUANTITY, row.index, Cause.MISMATCH, "수량 × 단가와 사진 금액 불일치·수량 확인 필요");
      reviews.add(UNIT_PRICE, row.index, Cause.MISMATCH, "수량 × 단가와 사진 금액 불일치·단가 확인 필요");
      reviews.add(AMOUNT, row.index, Cause.MISMATCH, "사진 금액 대조 필요");
    }
  }

  private static Integer exactQuotient(Long dividend, Integer divisor) {
    if (dividend == null || divisor == null || divisor <= 0 || dividend % divisor != 0) return null;
    long quotient = dividend / divisor;
    return quotient < 0 || quotient > Integer.MAX_VALUE ? null : (int) quotient;
  }

  private void corrected(Row row, Field field, String raw, Rule rule, String basis) {
    corrections.add(new SlipCorrection(field, row.index, raw, rule, basis));
  }

  private static String rowLabel(Row row) {
    return (row.index + 1) + "행 값";
  }
}
