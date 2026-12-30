package com.greenhouse.backend.sales.auction.domain.matching;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Matching rules shared by every auction house plus the rules of each house that has a result sheet
 * form. A house without a rule does not support automatic matching.
 */
public record AuctionMatchingRules(
    long version,
    List<VarietyAlias> varietyAliases,
    Map<String, String> genusAliases,
    List<MemoAlias> memoAliases,
    List<HouseRule> houseRules,
    Set<String> printedNamesAllowMemo,
    int maxRounds) {

  public enum GradeField {
    VARIETY_SUFFIX,
    GRADE,
    MEMO
  }

  /** The layout of an auction house's result sheet; it decides only that a house is supported. */
  public enum ResultForm {
    EUMSEONG,
    YANGJAE
  }

  /**
   * Reads printed {@code source} as {@code target}. With a genus, only rows and lots whose genus is
   * unknown or that genus.
   */
  public record VarietyAlias(String source, String target, String genus) {}

  /**
   * @param groupByNumberPrefix rows whose auction numbers share the part before the last {@code -}
   *     are one shipment batch
   * @param relativeGrades printed grades that are not lot grades, lowest first. They are skipped
   *     when reading grades, and adjacent pairs are compared by price.
   */
  public record HouseRule(
      long auctionHouseId,
      ResultForm form,
      boolean inheritMemo,
      boolean readMemoVariety,
      boolean groupByNumberPrefix,
      List<GradeField> gradeOrder,
      List<String> relativeGrades) {
    public HouseRule {
      gradeOrder = List.copyOf(gradeOrder);
      relativeGrades = List.copyOf(relativeGrades);
    }

    public boolean readsVarietySuffix() {
      return gradeOrder.contains(GradeField.VARIETY_SUFFIX);
    }
  }

  public record MemoAlias(
      long auctionHouseId, String genus, String source, Set<String> varieties) {}

  public Optional<HouseRule> house(long auctionHouseId) {
    return houseRules.stream().filter(rule -> rule.auctionHouseId() == auctionHouseId).findFirst();
  }

  public HouseRule forHouse(long auctionHouseId) {
    return house(auctionHouseId).orElseThrow();
  }

  public boolean supports(Long auctionHouseId) {
    return auctionHouseId != null && house(auctionHouseId).isPresent();
  }

  public boolean inheritsMemo(long auctionHouseId) {
    return house(auctionHouseId).map(HouseRule::inheritMemo).orElse(false);
  }

  public boolean readsVarietySuffix(Long auctionHouseId) {
    return auctionHouseId != null
        && house(auctionHouseId).map(HouseRule::readsVarietySuffix).orElse(false);
  }

  /**
   * Whether printed {@code name} and the {@code variety} of a lot of {@code genus} are read as the
   * same name. The lot keeps the name it was shipped under, so it is read through the aliases too.
   * Used by the simple candidate search; the matcher also resolves genus aliases.
   */
  public boolean aliasesVariety(String name, String variety, String genus) {
    var source = comparisonKey(name);
    return !source.isEmpty()
        && !Collections.disjoint(
            readings(source, comparisonKey(genus)),
            readings(comparisonKey(variety), comparisonKey(genus)));
  }

  /** The name itself and every name an alias for {@code genus} reads it as. */
  private Set<String> readings(String name, String genus) {
    return Stream.concat(
            Stream.of(name),
            varietyAliases.stream()
                .filter(
                    alias ->
                        comparisonKey(alias.source()).equals(name)
                            && (comparisonKey(alias.genus()).isEmpty()
                                || comparisonKey(alias.genus()).equals(genus)))
                .map(alias -> comparisonKey(alias.target())))
        .filter(value -> !value.isEmpty())
        .collect(Collectors.toSet());
  }

  /**
   * The next version after variety {@code from} was merged into {@code to}, or this one when
   * nothing changes. Aliases that led to {@code from} lead to {@code to}, and {@code from} itself
   * becomes an alias, so lots shipped under either name keep matching.
   *
   * @param genus genus of the variety that went away
   * @param stillUsed another variety is also called {@code from}; only rules of {@code genus} move
   */
  public AuctionMatchingRules withMergedVariety(
      String from, String to, String genus, boolean stillUsed) {
    String fromKey = comparisonKey(from);
    String toKey = comparisonKey(to);
    if (fromKey.isEmpty() || toKey.isEmpty() || fromKey.equals(toKey)) return this;
    String genusKey = genusKey(genus);

    var aliases = new LinkedHashMap<List<String>, VarietyAlias>();
    var scoped = new ArrayList<VarietyAlias>();
    for (var alias : varietyAliases) {
      boolean anyGenus = comparisonKey(alias.genus()).isEmpty();
      var next = alias;
      if (comparisonKey(alias.target()).equals(fromKey)
          && (anyGenus || genusKey(alias.genus()).equals(genusKey))) {
        if (anyGenus && stillUsed) scoped.add(new VarietyAlias(alias.source(), to, genus));
        else next = new VarietyAlias(alias.source(), to, alias.genus());
      }
      aliases.put(aliasKey(next), next);
    }
    scoped.forEach(alias -> aliases.putIfAbsent(aliasKey(alias), alias));
    boolean fromIsAlias =
        aliases.values().stream()
            .anyMatch(
                alias ->
                    comparisonKey(alias.source()).equals(fromKey)
                        && (comparisonKey(alias.genus()).isEmpty()
                            || genusKey(alias.genus()).equals(genusKey)));
    if (!fromIsAlias) {
      var alias = new VarietyAlias(from, to, stillUsed ? genus : null);
      aliases.put(aliasKey(alias), alias);
    }
    aliases
        .values()
        .removeIf(
            alias ->
                comparisonKey(alias.source()).equals(toKey)
                    && comparisonKey(alias.target()).equals(toKey));

    var memos =
        memoAliases.stream()
            .map(memo -> mergeMemo(memo, fromKey, to, genusKey, stillUsed))
            .toList();
    var nextAliases = List.copyOf(aliases.values());
    if (nextAliases.equals(varietyAliases) && memos.equals(memoAliases)) return this;
    return new AuctionMatchingRules(
        version + 1,
        nextAliases,
        genusAliases,
        memos,
        houseRules,
        printedNamesAllowMemo,
        maxRounds);
  }

  private MemoAlias mergeMemo(
      MemoAlias memo, String fromKey, String to, String genusKey, boolean stillUsed) {
    boolean anyGenus = comparisonKey(memo.genus()).isEmpty();
    if ((!anyGenus && !genusKey(memo.genus()).equals(genusKey))
        || memo.varieties().stream().noneMatch(name -> comparisonKey(name).equals(fromKey)))
      return memo;
    var names =
        memo.varieties().stream()
            .filter(name -> (anyGenus && stillUsed) || !comparisonKey(name).equals(fromKey))
            .collect(Collectors.toSet());
    if (names.stream().noneMatch(name -> comparisonKey(name).equals(comparisonKey(to))))
      names.add(to);
    return new MemoAlias(memo.auctionHouseId(), memo.genus(), memo.source(), Set.copyOf(names));
  }

  private static List<String> aliasKey(VarietyAlias alias) {
    return List.of(comparisonKey(alias.source()), comparisonKey(alias.genus()));
  }

  private String genusKey(String genus) {
    String key = comparisonKey(genus);
    return genusAliases.entrySet().stream()
        .filter(alias -> comparisonKey(alias.getKey()).equals(key))
        .map(alias -> comparisonKey(alias.getValue()))
        .findFirst()
        .orElse(key);
  }

  public static String comparisonKey(String value) {
    return value == null
        ? ""
        : Normalizer.normalize(value, Normalizer.Form.NFKC)
            .replaceAll("[\\s()·,~\\-]", "")
            .toUpperCase(Locale.ROOT);
  }

  public AuctionMatchingRules {
    if (maxRounds < 1) throw new IllegalArgumentException("maxRounds must be positive");
    varietyAliases = List.copyOf(varietyAliases);
    genusAliases = Map.copyOf(genusAliases);
    memoAliases = List.copyOf(memoAliases);
    houseRules = List.copyOf(houseRules);
    printedNamesAllowMemo = Set.copyOf(printedNamesAllowMemo);
  }
}
