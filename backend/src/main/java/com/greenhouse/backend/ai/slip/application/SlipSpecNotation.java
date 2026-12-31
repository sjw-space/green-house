package com.greenhouse.backend.ai.slip.application;

import java.util.List;
import java.util.regex.Pattern;

/**
 * The one way a written grade is stored. Only notations with the same meaning are unified; a grade
 * is never turned into another one, and text that is not recognized stays as written.
 *
 * @param spec the grade to fill in, or null when the cell holds none
 * @param notes traits written in the grade cell that belong in the item memo
 */
record SlipSpecNotation(String spec, List<String> notes) {
  private static final String UNIT = "(대|송이?|벌브)?";
  private static final String TO = "[-~–—]";
  private static final Pattern NO_GRADE = Pattern.compile("[-–—―ー]+");
  private static final Pattern NOTE = Pattern.compile("[(（]([^()（）]*)[)）]");
  private static final Pattern TRAIT = Pattern.compile("실생|무늬|중투|복륜|[가-힣]{1,3}끈");
  private static final Pattern LABEL = Pattern.compile("특상|[특대상중하보소]");
  private static final Pattern INCH = Pattern.compile("(\\d+(?:\\.\\d+)?)\\s*\"");
  private static final Pattern INCH_AND_LABEL =
      Pattern.compile("(?:" + INCH + "\\s*(특상|[특대상중하]))|(?:(특상|[특대상중하])\\s*" + INCH + ")");
  private static final Pattern COUNT =
      Pattern.compile(
          "([1-9]\\d*)\\s*%s(?:\\s*%s\\s*([1-9]\\d*)\\s*%s)?\\s*(이상|%s)?"
              .formatted(UNIT, TO, UNIT, TO));
  // Large or small pot, then its stem count. The ending stays as written.
  private static final Pattern POT_AND_COUNT =
      Pattern.compile("([대소])\\s*([1-9]\\d*)\\s*대?\\s*([-~]?)");

  static SlipSpecNotation of(String written) {
    if (written == null) return new SlipSpecNotation(null, List.of());
    String text = written.strip();
    if (NO_GRADE.matcher(text).matches()) return new SlipSpecNotation(null, List.of());
    if (TRAIT.matcher(text).matches()) return new SlipSpecNotation(null, List.of(text));
    String grade = grade(text);
    if (grade != null) return new SlipSpecNotation(grade, List.of());

    var notes = NOTE.matcher(text).results().map(m -> m.group(1).strip()).toList();
    String base = NOTE.matcher(text).replaceAll(" ").strip();
    grade = grade(base);
    if (base.isEmpty() && notes.size() == 1 && grade(notes.getFirst()) != null)
      return new SlipSpecNotation(grade(notes.getFirst()), List.of());
    // A number beside a grade splits the row's quantity, so the cell is left for the user.
    boolean traits =
        !notes.isEmpty() && notes.stream().noneMatch(n -> n.isEmpty() || n.matches(".*\\d.*"));
    if (!traits || (grade == null && !base.isEmpty()))
      return new SlipSpecNotation(written, List.of());
    String sized = notes.size() == 1 ? withPot(notes.getFirst(), grade) : null;
    return sized == null
        ? new SlipSpecNotation(grade, notes)
        : new SlipSpecNotation(sized, List.of());
  }

  /** Joins 대·소 written away from the stem count, as in 파루(小) 4대, or returns null. */
  static String withPot(String pot, String grade) {
    String size = hangul(pot.strip());
    if (!size.equals("대") && !size.equals("소")) return null;
    if (grade == null) return size;
    return grade.matches("[1-9]\\d*대?") ? size + " " + grade.replace("대", "") : null;
  }

  private static String grade(String written) {
    String text = hangul(written);
    if (LABEL.matcher(text).matches()) return text;
    var inch = INCH.matcher(text);
    if (inch.matches()) return inch.group(1) + "\"";
    var both = INCH_AND_LABEL.matcher(text);
    if (both.matches()) return both.group(2) == null ? both.group(3) : both.group(2);
    var pot = POT_AND_COUNT.matcher(text);
    if (pot.matches()) return pot.group(1) + " " + pot.group(2) + pot.group(3);
    var count = COUNT.matcher(text);
    if (!count.matches()) return null;
    String unit = unit(count.group(2));
    String lastUnit = unit(count.group(4));
    if (!unit.isEmpty() && !lastUnit.isEmpty() && !unit.equals(lastUnit)) return null;
    if (unit.isEmpty()) unit = lastUnit;
    String first = count.group(1);
    String last = count.group(3);
    boolean open = count.group(5) != null;
    if (last == null) return first + unit + (open ? "~" : "");
    return open || compare(first, last) >= 0 ? null : first + "~" + last + unit;
  }

  private static int compare(String first, String last) {
    return first.length() == last.length()
        ? first.compareTo(last)
        : Integer.compare(first.length(), last.length());
  }

  private static String unit(String written) {
    return written == null ? "" : written.equals("송") ? "송이" : written;
  }

  private static String hangul(String text) {
    return text.replace('大', '대')
        .replace('中', '중')
        .replace('小', '소')
        .replace('上', '상')
        .replace('下', '하')
        .replace('特', '특');
  }
}
