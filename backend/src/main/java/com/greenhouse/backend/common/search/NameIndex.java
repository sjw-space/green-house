package com.greenhouse.backend.common.search;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Snapshot of registered names for matching hand-written ones. Spaces and letter case are ignored.
 * Only an exact registered name or alias identifies an entry; every other hit is a candidate for a
 * person to choose from.
 *
 * @param <T> what a name stands for
 */
public final class NameIndex<T> {
  private static final Pattern SPACES = Pattern.compile("[ \t\n\r\u00a0\u3000]");
  private static final Pattern NOTE = Pattern.compile("[(（]([^()（）]*)[)）]");
  private static final Pattern NUMBER = Pattern.compile("^(\\d+)번?$");
  private static final Pattern ONE_NUMBER = Pattern.compile("^\\D*(\\d+)\\D*$");
  private static final int MAX_CANDIDATES = 5;

  /** Entries in the order used between equally good matches. */
  public record Entry<T>(T value, String name, List<String> aliases) {}

  public enum Kind {
    NAME,
    ALIAS,
    /** Same number with another or no prefix, such as 121 for A121. */
    NUMBER,
    PARTIAL,
    /** Differs by a few Hangul letters or characters. */
    SIMILAR
  }

  public record Candidate<T>(T value, Kind kind) {}

  /**
   * @param exact the only entry registered under the written name, or null
   * @param notes bracketed text that is not part of that entry's name
   * @param candidates possible entries when there is no exact one, best first
   */
  public record Match<T>(T exact, List<String> notes, List<Candidate<T>> candidates) {}

  private record Name(String compact, String original) {
    static Name of(String text) {
      String original = text.strip().toLowerCase(Locale.ROOT);
      return new Name(SPACES.matcher(original).replaceAll(""), original);
    }
  }

  private record Indexed<T>(T value, Name name, List<Name> aliases) {
    boolean anyMatch(Predicate<Name> test) {
      return test.test(name) || aliases.stream().anyMatch(test);
    }
  }

  private static final double SIMILAR_DISTANCE = 0.34;

  private final List<Indexed<T>> entries;
  private final Map<String, Match<T>> matches = new ConcurrentHashMap<>();

  public NameIndex(List<Entry<T>> entries) {
    this.entries =
        entries.stream()
            .map(
                e ->
                    new Indexed<>(
                        e.value(),
                        Name.of(e.name()),
                        e.aliases().stream()
                            .filter(a -> a != null && !a.isBlank())
                            .map(Name::of)
                            .toList()))
            .toList();
  }

  /**
   * Search for a person or a model reading an image. Entries that contain the query come first,
   * then entries that are the only one containing some leading part of it.
   *
   * @param within entries to consider at all
   * @param preferred entries to put first among equally good matches
   */
  public List<T> search(String query, Predicate<T> within, Predicate<T> preferred, int limit) {
    if (query == null) return List.of();
    var wanted = Name.of(query);
    if (wanted.compact().isEmpty()) return List.of();
    var scope = entries.stream().filter(e -> within.test(e.value())).toList();
    var found = new LinkedHashSet<Indexed<T>>();
    scope.stream()
        .filter(e -> e.anyMatch(n -> n.compact().contains(wanted.compact())))
        .forEach(found::add);
    found.addAll(uniquePrefixes(scope, wanted.compact()));
    found.addAll(sameNumber(scope, wanted.compact()));
    return found.stream()
        .sorted(
            Comparator.<Indexed<T>>comparingInt(e -> relevance(e, wanted.compact()))
                .thenComparingInt(e -> spelling(e, wanted.original()))
                .thenComparing(e -> !preferred.test(e.value()))
                .thenComparingInt(scope::indexOf))
        .limit(limit)
        .map(Indexed::value)
        .toList();
  }

  public static <T> Match<T> none() {
    return new Match<>(null, List.of(), List.of());
  }

  /** Matches one written name within all entries. Repeated names are matched once. */
  public Match<T> match(String written) {
    return match(written, value -> true);
  }

  public Match<T> match(String written, Predicate<T> within) {
    if (written == null || Name.of(written).compact().isEmpty()) return none();
    var scope = entries.stream().filter(e -> within.test(e.value())).toList();
    if (scope.size() == entries.size())
      return matches.computeIfAbsent(written, key -> find(key, scope));
    return find(written, scope);
  }

  private Match<T> find(String written, List<Indexed<T>> scope) {
    var candidates = new LinkedHashMap<Indexed<T>, Kind>();
    String whole = Name.of(written).compact();
    var exact = exact(scope, whole, candidates);
    if (exact != null) return new Match<>(exact.value(), List.of(), List.of());
    var notes = NOTE.matcher(written).results().map(m -> m.group(1).strip()).toList();
    String base = Name.of(NOTE.matcher(written).replaceAll(" ")).compact();
    if (candidates.isEmpty() && !notes.isEmpty() && !base.isEmpty()) {
      exact = exact(scope, base, candidates);
      if (exact != null) return new Match<>(exact.value(), notes, List.of());
    }
    for (String text : List.of(whole, base)) {
      if (text.isEmpty()) continue;
      sameNumber(scope, text).forEach(e -> candidates.putIfAbsent(e, Kind.NUMBER));
      scope.stream()
          .filter(e -> e.anyMatch(n -> n.compact().contains(text)))
          .forEach(e -> candidates.putIfAbsent(e, Kind.PARTIAL));
      uniquePrefixes(scope, text).forEach(e -> candidates.putIfAbsent(e, Kind.PARTIAL));
    }
    String text = base.isEmpty() ? whole : base;
    var distances = new HashMap<Indexed<T>, Double>();
    for (var entry : scope) {
      double distance = distance(entry, text);
      distances.put(entry, distance);
      if (distance <= SIMILAR_DISTANCE) candidates.putIfAbsent(entry, Kind.SIMILAR);
    }
    return new Match<>(
        null,
        List.of(),
        candidates.entrySet().stream()
            // A shared fragment and a near spelling are both guesses; the closer one goes first.
            .sorted(
                Comparator.<Map.Entry<Indexed<T>, Kind>>comparingInt(
                        e -> Math.min(e.getValue().ordinal(), Kind.PARTIAL.ordinal()))
                    .thenComparingDouble(e -> distances.get(e.getKey())))
            .limit(MAX_CANDIDATES)
            .map(e -> new Candidate<>(e.getKey().value(), e.getValue()))
            .toList());
  }

  /** Returns the only exact entry. Several exact entries become candidates instead. */
  private Indexed<T> exact(List<Indexed<T>> scope, String text, Map<Indexed<T>, Kind> candidates) {
    var byName = scope.stream().filter(e -> e.name().compact().equals(text)).toList();
    var byAlias =
        scope.stream()
            .filter(e -> e.aliases().stream().anyMatch(a -> a.compact().equals(text)))
            .toList();
    if (byName.size() == 1) return byName.getFirst();
    if (byName.isEmpty() && byAlias.size() == 1) return byAlias.getFirst();
    byName.forEach(e -> candidates.put(e, Kind.NAME));
    byAlias.forEach(e -> candidates.putIfAbsent(e, Kind.ALIAS));
    return null;
  }

  private static <T> int relevance(Indexed<T> entry, String text) {
    if (entry.name().compact().equals(text)) return 0;
    if (entry.aliases().stream().anyMatch(a -> a.compact().equals(text))) return 1;
    if (entry.name().compact().contains(text)) return 2;
    return entry.aliases().stream().anyMatch(a -> a.compact().contains(text)) ? 3 : 4;
  }

  private static <T> int spelling(Indexed<T> entry, String original) {
    if (entry.anyMatch(n -> n.original().equals(original))) return 0;
    return entry.anyMatch(n -> n.original().contains(original)) ? 1 : 2;
  }

  private static <T> List<Indexed<T>> uniquePrefixes(List<Indexed<T>> scope, String text) {
    var found = new ArrayList<Indexed<T>>();
    for (int end = text.offsetByCodePoints(0, 1);
        end < text.length();
        end = text.offsetByCodePoints(end, 1)) {
      String prefix = text.substring(0, end);
      var hits =
          scope.stream()
              .filter(e -> e.anyMatch(n -> n.compact().contains(prefix)))
              .limit(2)
              .toList();
      if (hits.isEmpty()) break;
      if (hits.size() == 1) found.add(hits.getFirst());
    }
    return found;
  }

  /** The whole number has to agree: 12 never stands for 121. */
  private static <T> List<Indexed<T>> sameNumber(List<Indexed<T>> scope, String text) {
    var written = NUMBER.matcher(text);
    if (!written.matches()) return List.of();
    String number = written.group(1);
    return scope.stream()
        .filter(
            e ->
                e.anyMatch(
                    n -> {
                      var registered = ONE_NUMBER.matcher(n.compact());
                      return registered.matches() && registered.group(1).equals(number);
                    }))
        .toList();
  }

  private static <T> double distance(Indexed<T> entry, String text) {
    // Digits identify codes such as CA15, so a near miss between two numbers is not a likeness.
    String letters = letters(text);
    String digits = text.replaceAll("\\D", "");
    return Stream.concat(Stream.of(entry.name()), entry.aliases().stream())
        .filter(
            n -> {
              String registered = n.compact().replaceAll("\\D", "");
              return digits.isEmpty() || registered.isEmpty() || registered.equals(digits);
            })
        .mapToDouble(n -> distance(letters, letters(n.compact())))
        .min()
        .orElse(1);
  }

  /** Hangul syllables split into consonants and vowels. */
  private static String letters(String text) {
    return Normalizer.normalize(text, Normalizer.Form.NFD);
  }

  /** Edit distance relative to the longer text. */
  private static double distance(String a, String b) {
    int[] row = new int[b.length() + 1];
    for (int j = 0; j <= b.length(); j++) row[j] = j;
    for (int i = 1; i <= a.length(); i++) {
      int diagonal = row[0];
      row[0] = i;
      for (int j = 1; j <= b.length(); j++) {
        int replaced = diagonal + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1);
        diagonal = row[j];
        row[j] = Math.min(replaced, Math.min(row[j], row[j - 1]) + 1);
      }
    }
    return (double) row[b.length()] / Math.max(1, Math.max(a.length(), b.length()));
  }
}
