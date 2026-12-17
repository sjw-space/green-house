package com.greenhouse.backend.sales.auction.domain.matching;

import static com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.comparisonKey;

import com.greenhouse.backend.sales.auction.domain.AuctionGrade;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

final class AuctionMatchEvidence {
  private final Set<String> configuredVarieties;
  private final AuctionMatchingRules rules;
  private final Set<String> genera;
  private final Map<String, String> aliases = new HashMap<>();
  private final Map<String, Map<String, String>> genusOnlyAliases = new HashMap<>();
  private final Map<String, String> genusAliases = new HashMap<>();
  private final Map<MemoKey, Set<String>> memoAliases = new HashMap<>();

  private record MemoKey(long auctionHouseId, String genus, String memo) {}

  /**
   * @param genera registered genus names as {@link AuctionMatchingRules#comparisonKey} values
   */
  AuctionMatchEvidence(AuctionMatchingRules rules, Set<String> genera) {
    this.rules = rules;
    this.genera = Set.copyOf(genera);
    rules
        .genusAliases()
        .forEach(
            (source, target) -> genusAliases.put(comparisonKey(source), comparisonKey(target)));
    for (var alias : rules.varietyAliases()) {
      var source = comparisonKey(alias.source());
      var target = comparisonKey(alias.target());
      var genus = genus(alias.genus());
      if (genus.isEmpty()) aliases.put(source, target);
      else genusOnlyAliases.computeIfAbsent(genus, unused -> new HashMap<>()).put(source, target);
    }
    configuredVarieties =
        rules.printedNamesAllowMemo().stream()
            .map(this::variety)
            .collect(Collectors.toUnmodifiableSet());
    for (var alias : rules.memoAliases())
      memoAliases.put(
          new MemoKey(
              alias.auctionHouseId(), comparisonKey(alias.genus()), comparisonKey(alias.source())),
          alias.varieties().stream().map(this::variety).collect(Collectors.toUnmodifiableSet()));
  }

  record Reading(
      Set<String> names,
      String family,
      AuctionGrade grade,
      AuctionGrade printedGrade,
      boolean inherited,
      boolean broad,
      boolean memoNamed,
      boolean mixed) {
    boolean named() {
      return !names.isEmpty();
    }
  }

  int maxRounds() {
    return rules.maxRounds();
  }

  /** {@code value} after the aliases that apply to every genus. */
  String variety(String value) {
    String key = comparisonKey(value);
    return aliases.getOrDefault(key, key);
  }

  /**
   * {@code value} after the aliases of {@code genus}, then the aliases of every genus. An unknown
   * genus (empty) takes the aliases of every genus condition.
   */
  String variety(String value, String genus) {
    String key = comparisonKey(value);
    if (genus.isEmpty()) {
      for (var scoped : genusOnlyAliases.values()) {
        var target = scoped.get(key);
        if (target != null) return target;
      }
    } else {
      var target = genusOnlyAliases.getOrDefault(genus, Map.of()).get(key);
      if (target != null) return target;
    }
    return aliases.getOrDefault(key, key);
  }

  String lotVariety(AuctionLotMatcher.Lot lot) {
    return variety(lot.variety(), genus(lot.family()));
  }

  /** The genus a row's names belong to: a registered genus it names, else its coarse family. */
  String genusOf(AuctionLotMatcher.Row row) {
    String required = requiredGenus(row);
    return required.isEmpty() ? genus(row.item()) : required;
  }

  private String genus(String value) {
    String key = comparisonKey(value);
    if (key.isEmpty()) return "";
    String normalized = genusAliases.getOrDefault(key, key);
    if (genera.contains(normalized)) return normalized;
    String family = family(normalized);
    return family.isEmpty() ? "" : comparisonKey(family);
  }

  boolean isKnownVariety(String name) {
    return configuredVarieties.contains(variety(name));
  }

  String printedVariety(AuctionLotMatcher.Row row, Set<String> knownVarieties) {
    String preferred = preferredName(row);
    if (preferred == null || !requiredGenus(row).isEmpty()) return "";
    String name = variety(preferred.split("/", 2)[0], genusOf(row));
    return row.variety() != null
            || configuredVarieties.contains(name)
            || knownVarieties.contains(name)
        ? name
        : "";
  }

  boolean groupsByNumberPrefix(AuctionLotMatcher.Row row) {
    return rules.forHouse(row.auctionHouseId()).groupByNumberPrefix();
  }

  /**
   * The relative grade printed just above the row's grade, or null when the row's grade is not a
   * relative grade or is the highest one.
   */
  String nextRelativeGrade(AuctionLotMatcher.Row row) {
    var grades =
        rules.forHouse(row.auctionHouseId()).relativeGrades().stream()
            .map(AuctionMatchEvidence::gradeKey)
            .toList();
    int index = grades.indexOf(gradeKey(row.grade()));
    return index < 0 || index + 1 >= grades.size() ? null : grades.get(index + 1);
  }

  static AuctionGrade grade(String raw) {
    return AuctionGrade.parse(raw);
  }

  static String gradeKey(String raw) {
    var grade = grade(raw);
    return grade == null ? comparisonKey(raw) : grade.normalized();
  }

  Reading read(AuctionLotMatcher.Row row, String requiredGenus) {
    return read(row, requiredGenus, false, Set.of());
  }

  Reading readMemoFallback(
      AuctionLotMatcher.Row row, String requiredGenus, Set<String> lotVarieties) {
    return read(row, requiredGenus, true, lotVarieties);
  }

  private Reading read(
      AuctionLotMatcher.Row row,
      String requiredGenus,
      boolean useMemoFallback,
      Set<String> lotVarieties) {
    String genus = requiredGenus.isEmpty() ? genus(row.item()) : requiredGenus;
    String printed = variety(row.item(), genus);
    String family = family(requiredGenus.isEmpty() ? printed : requiredGenus);
    String memo = variety(row.memo(), genus);
    if ("혼합".equals(comparisonKey(row.grade())) && (memo.isEmpty() || grade(row.memo()) != null))
      memo = "혼합";
    var profile = rules.forHouse(row.auctionHouseId());
    String preferred = preferredName(row);
    String[] parts = preferred == null ? new String[0] : preferred.split("/", 2);
    String name = parts.length == 0 ? "" : variety(parts[0], genus);
    var suffix = parts.length == 2 ? grade(parts[1]) : null;
    var printedGrade = grade(row.grade());
    var memoGrade = grade(row.memo());
    var comparison =
        profile.gradeOrder().stream()
            .map(
                field ->
                    switch (field) {
                      case VARIETY_SUFFIX -> suffix;
                      case GRADE ->
                          printedGrade != null
                                  && printedGrade.label() != null
                                  && profile.relativeGrades().stream()
                                      .map(AuctionMatchEvidence::gradeKey)
                                      .anyMatch(printedGrade.label()::equals)
                              ? null
                              : printedGrade;
                      case MEMO -> memoGrade;
                    })
            .filter(Objects::nonNull)
            .findFirst()
            .orElse(null);
    boolean explicit = row.variety() != null && !row.variety().isBlank();
    boolean broad =
        !requiredGenus.isEmpty()
            || !explicit
                && (name.isEmpty()
                    || !family.isEmpty()
                        && name.equals(family)
                        && !configuredVarieties.contains(name));
    var memoAlias =
        memoAliases.getOrDefault(
            new MemoKey(row.auctionHouseId(), family, memo),
            memoAliases.get(new MemoKey(row.auctionHouseId(), "", memo)));
    if ((profile.readMemoVariety() || memoAlias != null)
        && (useMemoFallback
            || !requiredGenus.isEmpty()
            || !explicit
                && (broad
                    || configuredVarieties.contains(printed)
                    || "혼합".equals(memo)
                    || memoAlias != null))) {
      var alias = memoAlias;
      if (alias != null && alias.size() > 1)
        return new Reading(
            alias, family, comparison, printedGrade, row.inheritedMemo(), true, true, true);
      if (alias != null && !alias.isEmpty())
        return new Reading(
            alias, family, comparison, printedGrade, row.inheritedMemo(), false, true, false);
      if (alias != null) memo = "";
      if (configuredVarieties.contains(memo) || useMemoFallback && lotVarieties.contains(memo))
        return new Reading(
            Set.of(memo),
            family,
            comparison,
            printedGrade,
            row.inheritedMemo(),
            false,
            true,
            false);
    }
    return new Reading(
        broad ? Set.of() : Set.of(name),
        family,
        comparison,
        printedGrade,
        false,
        broad,
        false,
        false);
  }

  String requiredGenus(AuctionLotMatcher.Row row) {
    String preferred = preferredName(row);
    String name = preferred == null ? "" : comparisonKey(preferred.split("/", 2)[0]);
    String normalized = genusAliases.getOrDefault(name, name);
    return genera.contains(normalized) ? normalized : "";
  }

  private static String preferredName(AuctionLotMatcher.Row row) {
    return row.variety() != null && !row.variety().isBlank() ? row.variety() : row.item();
  }

  static String family(String value) {
    String name = comparisonKey(value);
    if (name.contains("온시") || name.contains("알로하") || name.contains("트리포라")) return "온시디움";
    if (name.contains("카틀레야") || name.contains("카틀레아") || name.contains("카들레아")) return "카틀레야";
    if (name.contains("덴드로") || name.equals("덴")) return "덴";
    return "";
  }

  static String prefix(String number) {
    return number == null || !number.contains("-")
        ? ""
        : number.substring(0, number.lastIndexOf('-'));
  }
}
