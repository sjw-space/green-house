package com.greenhouse.backend.sales.api.document;

import java.util.Comparator;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 판매 실적 집계에 쓰는 전표 품목 규격의 정규화 값.
 *
 * <p>단위 없는 숫자는 속 기본 단위(카틀레야는 송이, 그 밖은 대)로 해석한다. 범위·열린 범위는 별도 규격으로 유지한다. 공백과 "-"는 미기재({@link
 * #label()}이 {@code null})다. 정렬은 숫자 → 인치 → 대·상·중·하 → 보·소 → 그 밖의 원문 → 미기재 순이다.
 */
public final class SalesSpecGrade implements Comparable<SalesSpecGrade> {

  public static final SalesSpecGrade UNSPECIFIED =
      new SalesSpecGrade(Kind.UNSPECIFIED, null, 0, 0, 0, null);

  private static final String CATTLEYA = "카틀레야";
  private static final String UNIT_BLOOM = "송이";
  private static final String UNIT_STEM = "대";
  private static final String LETTERS = "대상중하";
  private static final String SIZES = "보소";

  private static final Pattern COUNT =
      Pattern.compile("^(\\d+)\\s*(대|송이)?(?:\\s*([-~])\\s*(\\d+)\\s*(대|송이)?)?\\s*(이상|~|-)?$");
  private static final Pattern INCH = Pattern.compile("^(\\d+)\\s*(?:\"|인치)$");

  private static final Comparator<SalesSpecGrade> ORDER =
      Comparator.comparingInt((SalesSpecGrade grade) -> grade.kind.ordinal())
          .thenComparingInt(grade -> grade.rank)
          .thenComparingInt(grade -> grade.min)
          .thenComparingInt(grade -> grade.max)
          .thenComparingInt(grade -> grade.suffixRank)
          .thenComparing(grade -> grade.label, Comparator.nullsLast(Comparator.naturalOrder()));

  private enum Kind {
    COUNT,
    INCH,
    LETTER,
    SIZE,
    OTHER,
    UNSPECIFIED
  }

  private final Kind kind;
  private final String label;
  private final int rank;
  private final int min;
  private final int max;
  private final int suffixRank;

  private SalesSpecGrade(Kind kind, String label, int rank, int min, int max, Integer suffix) {
    this.kind = kind;
    this.label = label;
    this.rank = rank;
    this.min = min;
    this.max = max;
    this.suffixRank = suffix == null ? 0 : suffix;
  }

  public static SalesSpecGrade of(String genus, String rawSpec) {
    String spec = rawSpec == null ? "" : rawSpec.strip();
    if (spec.isEmpty() || spec.equals("-")) {
      return UNSPECIFIED;
    }
    if (spec.length() == 1 && LETTERS.contains(spec)) {
      return new SalesSpecGrade(Kind.LETTER, spec, LETTERS.indexOf(spec), 0, 0, null);
    }
    if (spec.length() == 1 && SIZES.contains(spec)) {
      return new SalesSpecGrade(Kind.SIZE, spec, SIZES.indexOf(spec), 0, 0, null);
    }
    Matcher inch = INCH.matcher(spec);
    if (inch.matches()) {
      int size = parse(inch.group(1));
      return new SalesSpecGrade(Kind.INCH, size + "\"", 0, size, size, null);
    }
    SalesSpecGrade count = parseCount(genus, spec);
    return count != null ? count : new SalesSpecGrade(Kind.OTHER, spec, 0, 0, 0, null);
  }

  private static SalesSpecGrade parseCount(String genus, String spec) {
    Matcher matcher = COUNT.matcher(spec);
    if (!matcher.matches()) {
      return null;
    }
    String firstUnit = matcher.group(2);
    String rangeSeparator = matcher.group(3);
    String secondUnit = matcher.group(5);
    String suffix = matcher.group(6);
    if (firstUnit != null && secondUnit != null && !firstUnit.equals(secondUnit)) {
      return null;
    }
    if (rangeSeparator != null && suffix != null) {
      return null;
    }
    String unit = firstUnit != null ? firstUnit : secondUnit;
    if (unit == null) {
      unit = defaultUnit(genus);
    }
    int min = parse(matcher.group(1));
    if (rangeSeparator != null) {
      int max = parse(matcher.group(4));
      if (max <= min) {
        return null;
      }
      return new SalesSpecGrade(Kind.COUNT, min + "~" + max + unit, unitRank(unit), min, max, 1);
    }
    if (suffix == null) {
      return new SalesSpecGrade(Kind.COUNT, min + unit, unitRank(unit), min, min, 0);
    }
    if (suffix.equals("-")) {
      return new SalesSpecGrade(Kind.COUNT, min + unit + "-", unitRank(unit), min, min, -1);
    }
    return new SalesSpecGrade(
        Kind.COUNT, min + unit + " 이상", unitRank(unit), min, Integer.MAX_VALUE, 2);
  }

  private static String defaultUnit(String genus) {
    return genus != null && genus.strip().equals(CATTLEYA) ? UNIT_BLOOM : UNIT_STEM;
  }

  private static int unitRank(String unit) {
    return unit.equals(UNIT_BLOOM) ? 0 : 1;
  }

  private static int parse(String digits) {
    try {
      return Integer.parseInt(digits);
    } catch (NumberFormatException exception) {
      return Integer.MAX_VALUE;
    }
  }

  /** 정규화된 규격. 미기재면 {@code null}. */
  public String label() {
    return label;
  }

  public boolean specified() {
    return kind != Kind.UNSPECIFIED;
  }

  @Override
  public int compareTo(SalesSpecGrade other) {
    return ORDER.compare(this, other);
  }

  @Override
  public boolean equals(Object other) {
    if (this == other) {
      return true;
    }
    if (!(other instanceof SalesSpecGrade grade)) {
      return false;
    }
    return kind == grade.kind && Objects.equals(label, grade.label);
  }

  @Override
  public int hashCode() {
    return Objects.hash(kind, label);
  }

  @Override
  public String toString() {
    return label == null ? "UNSPECIFIED" : label;
  }
}
